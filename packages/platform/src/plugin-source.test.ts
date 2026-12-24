import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { expect, it } from 'vitest'

const SOURCE = join(
  dirname(createRequire(import.meta.url).resolve('@capacitor/local-notifications/package.json')),
  'android/src/main/kotlin/com/capacitorjs/plugins/localnotifications',
)

/**
 * Our push service calls these classes directly, and they promise nothing. When this fails after an update: read
 * PhoneReminders.kt in apps/app/android, check in the new source that what it relies on still holds, and also what
 * docs/NOTIFICATIONS.md says under "What Android does". Then put in the new value.
 */
it.each([
  ['LocalNotification.kt', '864eccaac15e3f3b'],
  ['LocalNotificationManager.kt', '8fb677d60374c401'],
  ['LocalNotificationSchedule.kt', '7f660dc5ffd8703f'],
  ['NotificationStorage.kt', '2d44d9ea6a2d57af'],
])('%s is as it was when we read it', (file, known) => {
  const text = readFileSync(join(SOURCE, file), 'utf8').replaceAll('\r\n', '\n')
  expect(createHash('sha256').update(text).digest('hex').slice(0, 16)).toBe(known)
})
