import { expect, goTo, open, settled, test } from './site'

test('the visitor’s goal and its colour travel through the page', async ({ page }) => {
  await open(page)
  const exam = page.getByRole('button', { name: 'pass my exam' })
  await exam.click()
  await expect(page.getByLabel('One day I’ll')).toHaveValue('pass my exam')
  await expect(exam).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#one')).toHaveAttribute('data-area', 'education')
  await expect(page.locator('#path li').last()).toContainText('Pass my exam')
  await page.getByRole('button', { name: 'run 10 km' }).click()
  await expect(exam).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('#plan')).toHaveAttribute('data-area', 'health')
})

test('what the visitor writes stays text, and gets questions instead of guesses', async ({
  page,
}) => {
  await open(page)
  const words = '<img src=x onerror=alert(1)>'
  await page.getByLabel('One day I’ll').fill(words)
  await expect(page.locator('#path li').last().locator('b')).toHaveText(words)
  await expect(page.locator('#path img')).toHaveCount(0)
  await expect(page.locator('#path')).toContainText('What can you do this week?')
  await page.getByLabel('One day I’ll').fill('   ')
  await expect(page.locator('#path li').last()).toContainText('Run 10 km')
})

test('Fill the year fills it and goes on to today', async ({ page }) => {
  test.slow()
  await open(page)
  await settled(page)
  const fill = page.getByRole('button', { name: 'Fill the year' })
  test.skip(!(await fill.isVisible()), 'There is nothing to fill without WebGL')
  await fill.click()
  const day = await page.evaluate(() => new Date().toLocaleDateString('en', { weekday: 'long' }))
  await expect(page.getByRole('heading', { name: `There’s ${day}.` })).toBeVisible()
  // Without a graphics chip, filling it and going there can take ten seconds.
  await expect(page.locator('#ask')).toHaveCSS('opacity', '0', { timeout: 20_000 })
  await expect(page.locator('#week')).toHaveCSS('opacity', '1')
  await expect(page.locator('#count')).toContainText(`have 53 ${day}s`)
  // Back at the sentence with the keyboard, once the page has come to rest, it is seen again.
  const rests = () =>
    page.evaluate(async () => {
      const from = scrollY
      await new Promise((done) => setTimeout(done, 300))
      return scrollY - from
    })
  await expect.poll(rests).toBe(0)
  await page.getByLabel('One day I’ll').focus()
  await expect(page.locator('#ask')).toHaveCSS('opacity', '1')
})

test('a day passes while scrolling', async ({ page }) => {
  await open(page)
  await goTo(page, 'day')
  await expect(page.locator('#say li.on')).toContainText('It starts pale.')
  await expect(page.locator('#ring')).toContainText('Wake up')
  await expect(page.locator('#ring')).toHaveClass(/on/)
  await goTo(page, 'day', 0.55)
  await expect(page.locator('#say li.on')).toContainText('Forgot? It asks again.')
  await expect(page.locator('#ring')).toContainText('Still open today.')
  await goTo(page, 'day', 1)
  await expect(page.locator('#ring')).not.toHaveClass(/on/)
  await expect(page.locator('#screens picture.on')).toHaveCount(9)
  await expect(page.locator('#screens img').last()).toHaveJSProperty('complete', true)
})

test('a plan can be as small as one habit', async ({ page }) => {
  await open(page)
  await goTo(page, 'plan')
  await expect(page.locator('#path li')).toHaveCount(6)
  await page.getByRole('button', { name: 'One habit' }).click()
  await expect(page.locator('#path li')).toHaveCount(2)
  await page.getByRole('button', { name: 'Add a task' }).click()
  await expect(page.locator('#path li')).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Add a task' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('missing a day starts the streak again, and putting it back repairs it', async ({ page }) => {
  await open(page)
  await goTo(page, 'miss')
  const sum = page.locator('#sum')
  await expect(sum).toHaveText(/12\s*day streak now|day streak now\s*12/)
  const numbers = async () => (await sum.locator('dd').allTextContents()).map(Number)
  expect(await numbers()).toEqual([12, 17, 29])
  await page.getByRole('button', { name: 'Day 18 missed' }).click()
  expect(await numbers()).toEqual([30, 30, 30])
  await page.getByRole('button', { name: 'Day 30 missed' }).click()
  expect(await numbers()).toEqual([0, 29, 29])
  await expect(page.getByRole('button', { name: 'Day 30 missed' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('the screens slide with the arrows and the keys', async ({ page, isMobile }) => {
  await open(page)
  await goTo(page, 'look')
  const rail = page.getByRole('region', { name: 'Screens of the app' })
  const left = () => rail.evaluate((element) => element.scrollLeft)
  const back = page.getByRole('button', { name: 'Earlier screens' })
  if (!isMobile) {
    await expect(back).toBeDisabled()
    await page.getByRole('button', { name: 'More screens' }).click()
    await expect(back).toBeEnabled()
    await expect.poll(left).toBeGreaterThan(200)
    await back.click()
    await expect(back).toBeDisabled()
  }
  await rail.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(left).toBeGreaterThan(200)
})

test('the journal opens and locks again', async ({ page }) => {
  await open(page)
  const entry = page.locator('#entry')
  await expect(entry).toHaveAttribute('aria-hidden', 'true')
  await page.getByRole('button', { name: 'Unlock this entry' }).click()
  await expect(entry).toHaveAttribute('aria-hidden', 'false')
  await expect(entry).toHaveText(/Nearly skipped the run\. Went anyway, slowly\./)
  await page.getByRole('button', { name: 'Lock it again' }).click()
  await expect(entry).toHaveAttribute('aria-hidden', 'true')
})

test('the search opens on the computer', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: /Try the search/ }).click()
  await expect(page.locator('#window picture').last().locator('img')).toHaveCSS('opacity', '1')
  await page.getByRole('button', { name: /Close it/ }).click()
  await expect(page.locator('#window picture').last().locator('img')).toHaveCSS('opacity', '0')
})

test('the questions open', async ({ page }) => {
  await open(page)
  await page.getByText('Can anyone read my journal?').click()
  await expect(page.getByText('It isn’t end-to-end encrypted')).toBeVisible()
})

test('the name fills in, and a pointer colours the tiles around it', async ({ page }) => {
  await open(page)
  const name = page.getByRole('img', { name: 'Goalwren, spelled in 365 tiles' })
  await name.scrollIntoViewIfNeeded()
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await expect(name).toHaveClass(/reached/)
  await expect(name.locator('i:not(.corner)')).toHaveCount(365)
  const blank = name.locator('i.blank').nth(60)
  const box = await blank.boundingBox()
  if (!box) throw new Error('The tile is not there')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await expect(blank).toHaveClass(/on/)
  await expect(blank).not.toHaveClass(/on/)
})

test('everything can be done with a keyboard, and the focus is seen', async ({
  page,
  isMobile,
  browserName,
}) => {
  test.skip(isMobile || browserName === 'webkit', 'Safari’s Tab key passes links by')
  await open(page)
  const seen: string[] = []
  for (let i = 0; i < 90; i++) {
    await page.keyboard.press('Tab')
    const now = await page.evaluate(() => {
      const element = document.activeElement
      if (!element || element === document.body) return null
      const { outlineStyle, visibility } = getComputedStyle(element)
      const box = element.getBoundingClientRect()
      return {
        name: element.id || element.getAttribute('aria-label') || element.textContent?.trim() || '',
        isSeen: outlineStyle !== 'none' || element.id === 'wish',
        isThere: visibility === 'visible' && box.width > 0,
      }
    })
    if (!now) break
    expect(now, `focus on ${now.name}`).toMatchObject({ isSeen: true, isThere: true })
    seen.push(now.name)
  }
  for (const name of [
    'wish',
    'One habit',
    'Day 1 missed',
    'rail',
    'lock',
    'Windows',
    'Dark',
    'Privacy',
  ])
    expect(seen).toContain(name)
})
