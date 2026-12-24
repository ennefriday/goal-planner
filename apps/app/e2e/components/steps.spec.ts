import type { Page } from '@playwright/test'
import { expect, inDays, marathon, test, visit } from '../steps/open'

const plans = (page: Page) => page.getByRole('list', { name: 'Plans' }).locator(':scope > li')

test('a goal shows its plans, then loose milestones, then loose tasks', async ({ page, seed }) => {
  const { goal } = marathon(seed)
  seed.plan('Eat for training', { goal_id: goal, status: 'draft' })
  seed.milestone('Tell the family', { goal_id: goal })
  seed.tasks(['Sign up', 'Book a hotel'], { goal_id: goal }, 1)
  await visit(page, `/dev/steps/${goal}`)
  await expect(plans(page)).toHaveCount(2)
  await expect(page.getByRole('list', { name: 'Other milestones' })).toHaveText('Tell the family')
  await expect(page.getByRole('list', { name: 'Other tasks', exact: true })).toHaveText(
    'Book a hotel',
  )

  // Something new lands exactly where it was added.
  await page.getByRole('button', { name: 'Steps in Eat for training' }).click()
  await page.getByRole('button', { name: 'Add milestone to Eat for training' }).click()
  const sheet = page.getByRole('dialog', { name: 'Add a milestone' })
  await expect(sheet.getByRole('button', { name: /^Belongs to/ })).toContainText('Eat for training')
  await sheet.getByLabel('Name').fill('Cook at home for a week')
  await sheet.getByRole('button', { name: 'Add milestone' }).click()
  await expect(page.getByRole('list', { name: 'Milestones in Eat for training' })).toHaveText(
    'Cook at home for a week',
  )

  // A new plan is open at once, ready for its first step.
  await page.getByRole('button', { name: 'Add plan' }).click()
  await page.getByRole('dialog', { name: 'Add a plan' }).getByLabel('Name').fill('Raise money')
  await page.keyboard.press('Enter')
  await expect(plans(page)).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Steps in Raise money' })).toHaveAttribute(
    'aria-expanded',
    'true',
  )

  await page.getByRole('button', { name: 'Change the order' }).click()
  await page.getByRole('button', { name: 'Move Raise money up' }).click()
  await expect(plans(page)).toContainText(['Train for 12 weeks', 'Raise money', 'Eat for training'])
})

test('one task is one line and a way to add more', async ({ page, seed }) => {
  const goal = seed.goal('Learn to draw', 'education')
  seed.tasks(['Buy a notebook'], { goal_id: goal })
  await visit(page, `/dev/steps/${goal}`)
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
  await expect(page.getByText('Other tasks')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Change the order' })).toHaveCount(0)
  await expect(page.getByRole('main').getByRole('button', { name: /^Add/ })).toHaveCount(3)
})

test('a large goal opens only what comes next, and stays quick', async ({ page, seed }) => {
  const goal = seed.goal('Everything at once', 'career')
  for (let p = 1; p <= 5; p++) {
    const plan = seed.plan(`Plan ${p}`, { goal_id: goal, end_date: inDays(p * 30) })
    for (let m = 1; m <= 4; m++) {
      const milestone = seed.milestone(`Milestone ${p}.${m}`, { plan_id: plan })
      seed.tasks(
        [1, 2, 3, 4, 5].map((t) => `Task ${p}.${m}.${t}`),
        { milestone_id: milestone },
      )
    }
  }
  await visit(page, `/dev/steps/${goal}`)
  await expect(plans(page)).toHaveCount(5)
  await expect(page.getByRole('button', { name: /^Steps in/, expanded: true })).toHaveCount(2)
  await expect(page.getByRole('checkbox', { name: /^Task/ })).toHaveCount(5)

  // From the tap until the new progress is on the screen, measured inside the page.
  const took = await page.evaluate(async () => {
    const bar = document.querySelector('[role=progressbar]')
    const task = document.querySelector<HTMLElement>('input[aria-label="Task 1.1.1"]')
    if (!task) throw new Error('Task 1.1.1 is not on the screen')
    const start = performance.now()
    task.click()
    await new Promise<void>((done) => {
      new MutationObserver(() => done()).observe(bar as Element, { attributes: true })
    })
    return performance.now() - start
  })
  expect(took).toBeLessThan(1000)

  // What was opened stays open after a visit to a milestone.
  await page.getByRole('button', { name: 'Steps in Plan 4' }).click()
  await page.getByRole('link', { name: 'Milestone 4.2' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Milestone 4.2' })).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('button', { name: 'Steps in Plan 4' })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
})
