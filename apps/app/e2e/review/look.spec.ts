import { at, button, card, HABITS, REACHED, saveFullWeek, saveTasks, settled, test } from './open'

const DIR = '/tmp/claude-0/s/640483428527/scratchpad/shots-work'
for (const theme of ['light', 'dark'] as const)
  test(`look ${theme}`, async ({ page, openGoals, openApp, server, me }, info) => {
    const shot = async (name: string) => {
      await page.waitForTimeout(1300)
      await settled(page)
      await page.screenshot({ path: `${DIR}/review-${info.project.name}-${theme}-${name}.png` })
    }
    await page.emulateMedia({ colorScheme: theme })
    if (info.project.name === 'phone') await page.setViewportSize({ width: 390, height: 844 })
    saveFullWeek({ server, me })
    await openGoals(page, REACHED)
    server.save(
      me,
      'goals',
      { status: 'completed', completed_at: '2026-12-25T10:00:00Z' },
      REACHED[0]?.id ?? '',
    )
    await openApp(page, HABITS)
    await at(page)
    await card(page).waitFor()
    await shot('today')
    await at(page, '/progress')
    await shot('progress')
    await card(page).getByRole('link').click()
    for (const n of [1, 2, 3, 4, 5]) {
      await shot(`step${n}`)
      if (n < 5) await button(page, 'Next').click()
    }
  })
test('look quiet', async ({ page, openApp, server, me }, info) => {
  saveTasks({ server, me }, [
    { title: 'Call Ana', done: 1 },
    { title: 'Old', done: 30 },
  ])
  await openApp(page, [])
  await at(page, '/review')
  await page.waitForTimeout(800)
  await settled(page)
  await page.screenshot({ path: `${DIR}/review-${info.project.name}-quiet.png` })
})
