// biome-ignore-all lint: a tool, not a test. A plan and its milestones, for the films.
import { milestones, planId } from './life'
import { onPhone, ready, shoot, test } from './shoot'

onPhone()

const plan = `/goals/plans/${planId}`
for (const view of ['list', 'timeline', 'progress'])
  test(`plan-${view}`, async ({ page, film }) => {
    await film({ path: plan })
    const name = view[0]!.toUpperCase() + view.slice(1)
    await page.getByRole('radio', { name, exact: true }).check({ force: true })
    await page.waitForTimeout(900)
    // The milestones already reached are part of the path.
    if (view === 'list') await page.getByRole('button', { name: /^Show done/ }).click()
    await page.getByRole('region', { name: 'Steps' }).evaluate((element) => {
      scrollTo(0, element.getBoundingClientRect().top + scrollY - 160)
    })
    await ready(page)
    await shoot(page, `plan-${view}`)
  })

test('plan-long', async ({ page, film }) => {
  await film({ path: plan })
  await shoot(page, 'plan-long', { long: true })
})

test('milestone', async ({ page, film }) => {
  await film({ path: `/goals/milestones/${milestones.eight}` })
  await shoot(page, 'milestone')
})
