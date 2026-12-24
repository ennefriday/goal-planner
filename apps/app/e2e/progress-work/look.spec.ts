import {
  block,
  dice,
  GOALS,
  goalId,
  openProgress,
  saveMoods,
  saveTasks,
  settled,
  test,
} from './open'

const DIR = '/tmp/claude-0/s/640483428527/scratchpad/shots-work'
for (const theme of ['light', 'dark'] as const)
  test(`look ${theme}`, async ({ page, openGoals, server, me }, info) => {
    await page.emulateMedia({ colorScheme: theme })
    const roll = dice(3)
    saveTasks(
      { server, me },
      Array.from({ length: 160 }, () => ({
        done: Math.floor(roll() * 300),
        due: roll() > 0.5 ? Math.floor(roll() * 300) : undefined,
      })),
    )
    saveTasks({ server, me }, [{ title: 'a', due: 3 }, { title: 'b', due: -3 }, { title: 'c' }])
    saveMoods(
      { server, me },
      Object.fromEntries(
        Array.from({ length: 200 }, (_, n) => n + 1)
          .filter((n) => n && roll() > 0.35)
          .map((n) => [n, 1 + Math.floor(5 * Math.sqrt(roll()))]),
      ),
    )
    await page.setViewportSize({ width: info.project.name === 'phone' ? 390 : 1280, height: 2600 })
    await openGoals(
      page,
      [
        ...GOALS,
        {
          id: goalId(4),
          title: 'Paint the kitchen',
          area: 'financial',
          status: 'completed',
          percent: 100,
          line: [[20, 60]],
        },
      ],
      '/progress',
    )
    for (const unit of ['week', 'month', 'year'] as const) {
      await openProgress(page, unit)
      await block(page, 'Mood')
        .getByText(/Checked in/)
        .waitFor()
      await settled(page)
      await page.screenshot({ path: `${DIR}/${info.project.name}-${theme}-${unit}.png` })
    }
  })
