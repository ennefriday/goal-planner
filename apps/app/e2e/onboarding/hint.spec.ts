import { rowsOf } from '../phone'
import { button, expect, press, profileOf, Q, reopen, skip, test, title, write } from './open'

test('one quiet line offers what is still missing, one at a time', async ({ page, open }) => {
  await open()
  await skip(page, Q.areas)
  await skip(page, Q.goal)
  await write(page, Q.habit, 'Read')
  await press(page, 'Next')
  await press(page, 'Later today')
  await press(page, 'Open today')

  await press(page, 'Add a goal to aim for')
  const form = page.getByRole('dialog')
  await form.getByRole('textbox').first().fill('Read a shelf of books')
  await form.getByRole('button', { name: 'Add goal' }).click()
  await expect(title(page, 'Read a shelf of books')).toBeVisible()
  await reopen(page)

  await press(page, 'Take a minute to check in')
  await expect(button(page, /^What matters today/)).toBeFocused()
  // With the card put away there is nothing to point at.
  await press(page, 'Put away for this morning')
  await press(page, 'Write your first journal line')
  await expect(page).toHaveURL(/\/journal\/.+new/)
})

test('it can be put away for good, and is gone after two weeks', async ({
  page,
  open,
  server,
  me,
}) => {
  await open()
  await press(page, 'Skip')
  await write(page, Q.goal, 'see the sea')
  await press(page, 'Next')
  await write(page, Q.habit, 'Walk')
  await press(page, 'Next')
  await expect(title(page, Q.start)).toBeVisible()
  await press(page, 'Not now')
  const line = button(page, 'Take a minute to check in')
  await press(page, 'No more hints')
  await expect(line).toHaveCount(0)
  await press(page, 'Undo')
  await expect(line).toBeVisible()
  await press(page, 'No more hints')
  await expect.poll(() => profileOf(server, me)?.onboarding_step).toBeNull()
  await expect.poll(async () => rowsOf(page, 'outbox')).toEqual([])
  await reopen(page)
  await expect(button(page, /^Walk/)).toBeVisible()
  await page.waitForTimeout(300)
  await expect(line).toHaveCount(0)

  const finished = (onboarding_done_at: string) =>
    server.save(me, 'profiles', { onboarding_step: 'end', onboarding_done_at }, me.id)
  finished('2026-12-10T09:00:00.000Z')
  await reopen(page)
  await expect(line).toBeVisible()
  finished('2026-12-09T09:00:00.000Z')
  await reopen(page)
  await expect(button(page, /^Walk/)).toBeVisible()
  await expect(button(page, 'No more hints')).toHaveCount(0)
})
