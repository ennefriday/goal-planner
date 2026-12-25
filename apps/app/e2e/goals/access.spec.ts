import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import {
  button,
  daysAgo,
  expect,
  goalId,
  inDays,
  part,
  progress,
  type SeedGoal,
  settled,
  test,
} from './open'

const LONG = 'Finish the scholarship application and send it to Mr Adeyemi-Oluwaseunfunmilayo'
const goals: SeedGoal[] = [
  {
    id: goalId(1),
    title: 'Run a half marathon',
    why: 'I want to feel strong at 40.',
    area: 'health',
    deadline: inDays(75),
    notes: 'Easy days easy.',
    tasks: [
      { title: 'Buy shoes', due: inDays(1) },
      { title: 'Check-up', status: 'done' },
    ],
    milestones: [{ title: 'Race day', due: inDays(75) }],
    habits: [
      { name: 'Morning run', done: [0, 1, 3] },
      { name: 'Stretch', status: 'paused' },
    ],
    line: [
      [20, 0],
      [4, 10],
    ],
  },
  {
    id: goalId(2),
    title: LONG,
    area: 'education',
    colour: 'personal',
    deadline: daysAgo(3),
    number: { target: 1_500_000, unit: 'naira in the savings account', updates: [[5, 900_000]] },
  },
  { id: goalId(3), title: 'Read 24 books', area: 'mental', status: 'completed', percent: 100 },
  { id: goalId(4), title: 'Open the shop', area: 'business', status: 'on_hold', percent: 40 },
  { id: goalId(5), title: 'Call home', area: 'relationships', percent: 100 },
  { id: goalId(6), title: 'Old idea', area: 'spiritual', status: 'cancelled' },
]
const PATHS = goals.map(({ id }) => `/goals/${id}`)
const PARTS = ['Why it matters', 'Life area', 'Colour', 'Dates', 'How to measure it', 'Notes']

async function visit(page: Page, path: string) {
  await page.goto(path)
  if (path === '/goals') await expect(page.getByText('6 goals')).toBeVisible()
  else await expect(progress(page)).toBeVisible()
  await settled(page)
}

async function openEverything(page: Page) {
  await visit(page, `/goals/${goalId(1)}`)
  await button(page, 'Edit').click()
  for (const name of PARTS) await part(page, name).click()
  await page.getByRole('radio', { name: 'New area' }).check()
  await page.getByRole('radio', { name: 'A number' }).check()
  await settled(page)
}

const SHEETS: [name: string, path: string, open: (page: Page) => Promise<void>][] = [
  ['filters', '/goals', (page) => button(page, 'Filter and sort').click()],
  ['menu', `/goals/${goalId(1)}`, (page) => button(page, 'Goal actions').click()],
  [
    'colour',
    `/goals/${goalId(1)}`,
    async (page) => {
      await button(page, 'Goal actions').click()
      await button(page, 'Colour').click()
    },
  ],
  ['add', `/goals/${goalId(1)}`, (page) => button(page, 'Add').click()],
  [
    'delete',
    `/goals/${goalId(1)}`,
    async (page) => {
      await button(page, 'Goal actions').click()
      await button(page, 'Delete').click()
    },
  ],
  ['by hand', `/goals/${goalId(5)}`, (page) => button(page, 'Update').click()],
  ['celebration', `/goals/${goalId(5)}`, (page) => button(page, 'Complete goal').click()],
]

async function problems(page: Page) {
  await settled(page)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)
}

for (const theme of ['light', 'dark'] as const) {
  test(`no automatic accessibility problems on the ${theme} screens`, async ({
    page,
    openGoals,
  }) => {
    test.slow()
    await page.emulateMedia({ colorScheme: theme })
    await openGoals(page)
    expect(await problems(page)).toEqual([])
    await openGoals(page, goals)
    for (const path of ['/goals', ...PATHS]) {
      await visit(page, path)
      expect(await problems(page), path).toEqual([])
    }
    await visit(page, '/goals')
    await button(page, 'Show as list').click()
    expect(await problems(page)).toEqual([])
    await button(page, 'Change the order').click()
    expect(await problems(page)).toEqual([])
  })

  test(`no automatic accessibility problems in the ${theme} sheets`, async ({
    page,
    openGoals,
  }) => {
    test.slow()
    await page.emulateMedia({ colorScheme: theme })
    await openGoals(page, goals)
    for (const [name, path, open] of SHEETS) {
      await visit(page, path)
      await open(page)
      await expect(page.getByRole('dialog')).toHaveCount(1)
      expect(await problems(page), name).toEqual([])
    }
    // Tall enough for all of it, because what is half scrolled away can't be measured.
    const { width } = page.viewportSize() ?? { width: 390 }
    await page.setViewportSize({ width, height: 2400 })
    await openEverything(page)
    expect(await problems(page)).toEqual([])
  })
}

/** What sticks out of a 320px screen. */
const spills = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main *, [role=dialog] *')]
      .filter((node) => {
        const box = node.getBoundingClientRect()
        const hidden = node.closest('.sr-only, svg, .fill')
        return !hidden && box.width > 0 && (box.right > 320.5 || box.left < -0.5)
      })
      .map((node) => `${node.tagName} ${node.className} ${node.textContent?.slice(0, 40)}`),
  )

for (const size of ['100%', '200%']) {
  test(`fits a small phone with text at ${size}`, async ({ page, openGoals, isMobile }) => {
    test.skip(!isMobile, 'phones only')
    test.slow()
    await page.setViewportSize({ width: 320, height: 640 })
    await page.addInitScript((fontSize) => {
      addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = fontSize
      })
    }, size)
    await openGoals(page, goals)
    for (const path of ['/goals', ...PATHS]) {
      await visit(page, path)
      expect(await spills(page), path).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    }
    await visit(page, '/goals')
    await button(page, 'Show as list').click()
    expect(await spills(page)).toEqual([])
    await button(page, 'Change the order').click()
    expect(await spills(page)).toEqual([])
    for (const [name, path, open] of SHEETS) {
      await visit(page, path)
      await open(page)
      await settled(page)
      expect(await spills(page), name).toEqual([])
    }
    await openEverything(page)
    expect(await spills(page)).toEqual([])
  })
}

test('everything you can tap is at least 44px', async ({ page, openGoals, isMobile }) => {
  test.skip(!isMobile, 'phones only')
  await page.setViewportSize({ width: 390, height: 844 })
  await openGoals(page, goals)
  for (const path of ['/goals', ...PATHS]) {
    await visit(page, path)
    const small = await page
      .getByRole('main')
      .locator('button, a, input')
      .evaluateAll((nodes) =>
        nodes
          .map((node) => ({ name: node.textContent, box: node.getBoundingClientRect() }))
          .filter(({ box }) => box.width > 0 && (box.width < 44 || box.height < 44))
          .map(({ name, box }) => `${name} ${box.width}x${box.height}`),
      )
    expect(small, path).toEqual([])
  }
})

test('a goal can be added, filled and completed with the keyboard alone', async ({
  page,
  openGoals,
}) => {
  await openGoals(page)
  const keys = page.keyboard
  const tabTo = async (name: string | RegExp) => {
    const wanted = page.getByRole('button', { name }).filter({ visible: true }).first()
    for (let n = 0; n < 40; n++) {
      if (await wanted.evaluate((node) => node === document.activeElement)) return
      await keys.press('Tab')
    }
    throw new Error(`Tab never reached ${name}`)
  }
  await tabTo('Add a goal')
  await keys.press('Enter')
  await keys.type('Learn Spanish')
  await tabTo(/^How to measure it/)
  await keys.press('Enter')
  await keys.press('Tab')
  await keys.press('ArrowRight')
  await keys.press('ArrowRight')
  await expect(page.getByRole('radio', { name: 'By hand' })).toBeChecked()
  await keys.press('Enter')
  await expect(page).toHaveTitle('Learn Spanish · Goalwren')

  await tabTo('Update')
  await keys.press('Enter')
  await keys.press('End')
  await keys.press('Enter')
  await expect(progress(page)).toContainText('100%')
  await expect(button(page, 'Update')).toBeFocused()
  await tabTo('Complete goal')
  await keys.press('Enter')
  await tabTo('Done')
  await keys.press('Enter')
  await expect(progress(page)).toContainText('Completed')

  await button(page, 'Goal actions').focus()
  await keys.press('Enter')
  await tabTo('Delete')
  await keys.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Delete this goal?' })).toBeVisible()
  await settled(page)
  await keys.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(button(page, 'Goal actions')).toBeFocused()
})

test('with reduced motion nothing moves', async ({ page, openGoals }) => {
  const moving = () => page.evaluate(() => document.getAnimations().length)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openGoals(page, goals, `/goals/${goalId(5)}`)
  expect(await moving()).toBe(0)
  await button(page, 'Complete goal').click()
  await expect(page.getByRole('dialog', { name: 'You reached your goal' })).toBeVisible()
  expect(await moving()).toBe(0)
})
