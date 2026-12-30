import { openPage } from '../settings/open'
import { goTo } from '../signed-in'
import {
  card,
  expect,
  newEntry,
  paper,
  restart,
  saved,
  setHidden,
  styles,
  test,
  title,
} from './open'

test('a new entry opens with the cursor in it, saves by itself and is in the list', async ({
  page,
  server,
  me,
  openJournal,
}) => {
  await openJournal(page)
  await expect(page.getByText('Your thoughts, kept private.')).toBeVisible()
  await newEntry(page)
  await expect(page).toHaveTitle('Journal entry · Goalwren')
  await page.keyboard.type('A quiet day.')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await expect.poll(() => saved(server, me)).toEqual(['A quiet day.'])
  await title(page).fill('Wednesday')
  // Enter goes on to the text.
  await title(page).press('Enter')
  await expect(paper(page)).toBeFocused()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(card(page, 'Wednesday')).toContainText('A quiet day.')
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(1)
  await expect.poll(() => saved(server, me)).toEqual(['Wednesday: A quiet day.'])
})

test('without a connection it opens, saves and is still there after closing the app', async ({
  page,
  server,
  me,
  openJournal,
}) => {
  // The editor comes in by itself while the app is idle, also before anyone opened the journal.
  const editor = page.waitForResponse(/paper-.*\.js/)
  await openJournal(page, [], '/')
  await (await editor).finished()
  // The files it needs come next to it.
  await page.waitForLoadState('networkidle')
  await goTo(page, 'Journal')
  // The server can't be reached, and neither can any file of the app.
  let connect = () => {}
  server.hold = new Promise<void>((done) => {
    connect = done
  })
  await page.route(/assets/, (route) => route.abort())
  await newEntry(page)
  await page.keyboard.type('Written offline')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.unroute(/assets/)
  await restart(page)
  await expect(paper(page)).toHaveText('Written offline')
  connect()
  await expect.poll(() => saved(server, me)).toEqual(['Written offline'])
})

test('words typed a moment before leaving are kept, whatever the way out', async ({
  page,
  openJournal,
}) => {
  await openJournal(page)
  await newEntry(page)
  await page.keyboard.type('One')
  await page.goBack()
  await expect(card(page, 'One')).toBeVisible()

  await card(page, 'One').click()
  await paper(page).click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(' two')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(card(page, 'One two')).toBeVisible()

  // The phone puts the app away, and later ends it without another word.
  await card(page, 'One two').click()
  await paper(page).click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(' three')
  await setHidden(page, true)
  await page.waitForTimeout(100)
  await restart(page)
  await expect(paper(page)).toHaveText('One two three')

  // It crashes a second after the last key.
  await paper(page).click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(' four')
  await page.waitForTimeout(1000)
  await page.goto('about:blank')
  await page.goto('/journal')
  await expect(card(page, 'One two three four')).toBeVisible()
})

test('leaving a new entry untouched, or emptying it, leaves nothing behind', async ({
  page,
  server,
  me,
  openJournal,
}) => {
  await openJournal(page)
  await newEntry(page)
  await page.goBack()
  await expect(page.getByText('Your thoughts, kept private.')).toBeVisible()
  await newEntry(page)
  await page.keyboard.type('Never mind')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Backspace')
  await page.goBack()
  await expect(page.getByText('Your thoughts, kept private.')).toBeVisible()
  await expect.poll(() => saved(server, me)).toEqual([])
  await page.goto('/settings/data')
  await expect(page.getByText('Nothing in the trash.')).toBeVisible()
})

test('the evening’s mood comes along into a new entry', async ({
  page,
  server,
  me,
  openJournal,
}) => {
  await openJournal(page, [], '/journal/new?mood=4')
  await expect(paper(page)).toBeFocused()
  await expect(page.getByText('Mood: good.')).toBeAttached()
  await page.keyboard.type('More about today')
  await expect.poll(() => saved(server, me)).toEqual(['More about today'])
  // The address now names the entry, so a reload finds it.
  await expect(page).toHaveURL(/\/journal\/[0-9a-f-]{36}$/)
  await restart(page)
  await expect(paper(page)).toHaveText('More about today')
  await expect(page.getByText('Mood: good.')).toBeAttached()
})

test('styles by button and by typing, with undo', async ({ page, openJournal }) => {
  await openJournal(page, [], '/journal/new')
  const style = (name: string) => styles(page).getByRole('button', { name, exact: true })
  await style('Heading').click()
  await expect(style('Heading')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.type('Plan\n')
  await style('Bold').click()
  await page.keyboard.type('Bold')
  await style('Bold').click()
  await style('Italic').click()
  await page.keyboard.type(' and slanted')
  await style('Italic').click()
  await page.keyboard.type('\n- one\ntwo\n\n1. first\n\n[ ] Call mum\n\n> Said\n')
  const text = paper(page)
  await expect(text.getByRole('heading', { level: 2, name: 'Plan' })).toBeVisible()
  await expect(text.locator('strong')).toHaveText('Bold')
  await expect(text.locator('em')).toHaveText('and slanted')
  await expect(text.locator('ul:not([data-type]) > li')).toHaveText(['one', 'two'])
  await expect(text.locator('ol > li')).toHaveText(['first'])
  await expect(text.locator('blockquote')).toHaveText('Said')
  await text.getByRole('checkbox', { name: 'Call mum' }).check()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await restart(page)
  await expect(paper(page).getByRole('checkbox', { name: 'Call mum' })).toBeChecked()
  await expect(paper(page).locator('ol > li')).toHaveText(['first'])
  await paper(page).getByText('Said').click()
  await page.keyboard.type('X')
  await style('Undo typing').click()
  await expect(text.locator('blockquote')).toHaveText('Said')
})

test.describe('pasting', () => {
  // The colours and sizes of what is pasted are refused already as it is read.
  test.use({ mayLog: /^Applying inline style violates/ })

  test('what is pasted keeps its words and simple styles, and nothing that runs or opens', async ({
    page,
    openJournal,
  }) => {
    await openJournal(page, [], '/journal/new')
    await paper(page).evaluate((node) => {
      const data = new DataTransfer()
      data.setData(
        'text/html',
        `<h1 style="color:red">Big</h1><p onclick="alert(1)">Some <a href="javascript:alert(1)">link</a>
       <b>bold</b> <span style="font-size:90px">huge</span></p><img src="https://example.com/x.png" onerror="alert(1)">
       <script>alert(1)</script><iframe src="https://example.com"></iframe><table><tr><td>Cell</td></tr></table>
       <ul><li>Point</li></ul>`,
      )
      data.setData('text/plain', 'plain')
      node.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
      )
    })
    const text = paper(page)
    await expect(text.getByRole('heading', { level: 2, name: 'Big' })).toBeVisible()
    await expect(text).toContainText('Some link bold huge')
    await expect(text).toContainText('Cell')
    await expect(text.locator('li')).toHaveText(['Point'])
    const left = await text.evaluate((node) => ({
      tags: [...new Set([...node.querySelectorAll('*')].map(({ tagName }) => tagName))].sort(),
      risky: [...node.querySelectorAll('*')].flatMap((element) =>
        [...element.attributes]
          .map(({ name }) => name)
          .filter((name) => /^(on|style|href|src)/.test(name)),
      ),
    }))
    expect(left.tags.filter((tag) => tag !== 'BR')).toEqual(['H2', 'LI', 'P', 'STRONG', 'UL'])
    expect(left.risky).toEqual([])
  })
})

test('an entry that is full takes in no more, and says so', async ({ page, openJournal }) => {
  await openJournal(page, [{ text: 'word '.repeat(18_900) }])
  await card(page, 'word').click()
  await paper(page).click()
  await paper(page).evaluate((node) => {
    const data = new DataTransfer()
    data.setData('text/plain', 'more '.repeat(200))
    node.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    )
  })
  await expect(page.getByText(/An entry holds about 95,000 characters/)).toBeVisible()
  await expect(paper(page)).not.toContainText('more')
})

test('an entry from a newer app is shown, but can’t be changed here', async ({
  page,
  openJournal,
}) => {
  const body = { type: 'doc', content: [{ type: 'drawing', attrs: { lines: 3 } }] }
  await openJournal(page, [{ text: 'My sketch', body }])
  await card(page, 'My sketch').click()
  await expect(page.getByText('written with a newer Goalwren')).toBeVisible()
  await expect(page.getByRole('main').getByText('My sketch')).toBeVisible()
  await expect(paper(page)).toHaveCount(0)
})

test('deleting can be undone, and an entry comes back from the trash', async ({
  page,
  openJournal,
}) => {
  await openJournal(page, [{ title: 'Keep me', text: 'Words' }])
  const remove = async () => {
    await card(page, 'Keep me').click()
    await page.getByRole('button', { name: 'Entry actions' }).click()
    await page.getByRole('menuitem', { name: 'Delete' }).click()
    await expect(page.getByText('Entry deleted')).toBeVisible()
    await expect(card(page, 'Keep me')).toHaveCount(0)
  }
  await remove()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(card(page, 'Keep me')).toBeVisible()
  await remove()
  await page.goto('/settings/data')
  await page.getByRole('button', { name: 'Restore Keep me' }).click()
  await goTo(page, 'Journal')
  await expect(card(page, 'Keep me')).toBeVisible()
})

test('an address of an entry that is gone says so', async ({ page, openJournal }) => {
  await openJournal(page, [], '/journal/00000000-0000-4000-8000-000000000000')
  await expect(page.getByText('This entry was deleted.')).toBeVisible()
  await page.getByRole('link', { name: 'Go to your journal' }).click()
  await expect(page.getByText('Your thoughts, kept private.')).toBeVisible()
})

test('signing out right after typing loses nothing', async ({ page, server, me, openJournal }) => {
  await openJournal(page, [], '/journal/new')
  await expect(paper(page)).toBeFocused()
  // The server is slow, so the words can't have been sent yet.
  let answer = () => {}
  server.hold = new Promise<void>((done) => {
    answer = done
  })
  await page.keyboard.type('Last words')
  await page.getByRole('button', { name: 'Back' }).click()
  await goTo(page, 'Settings')
  await openPage(page, 'Account')
  await page.getByRole('button', { name: 'Sign out' }).click()
  const sync = page.getByRole('dialog').getByRole('button', { name: 'Sync, then sign out' })
  await sync.click()
  answer()
  await expect(page.getByRole('button', { name: 'Use email' })).toBeVisible()
  expect(saved(server, me)).toEqual(['Last words'])
})
