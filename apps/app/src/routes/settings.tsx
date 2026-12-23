import { createFileRoute } from '@tanstack/react-router'
import { RemindersSection } from '../reminders/section'
import { Screen } from '../shell/screen'
import { THEMES, useTheme } from '../theme'

export const Route = createFileRoute('/settings')({ component: SettingsScreen })

const LABELS = { system: 'Same as device', light: 'Light', dark: 'Dark' }

function SettingsScreen() {
  const { theme, setTheme } = useTheme()
  return (
    <Screen title="Settings">
      <fieldset className="max-w-md">
        <legend className="pb-2 font-bold text-title">Theme</legend>
        <div className="overflow-hidden rounded-lg bg-surface">
          {THEMES.map((option) => (
            <label
              key={option}
              className="flex h-14 cursor-pointer items-center justify-between border-line border-b px-4 font-semibold last:border-b-0 has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-ink"
            >
              {LABELS[option]}
              <input
                type="radio"
                name="theme"
                value={option}
                checked={theme === option}
                onChange={() => setTheme(option)}
                className="size-5 accent-ink outline-none"
              />
            </label>
          ))}
        </div>
      </fieldset>
      <RemindersSection />
    </Screen>
  )
}
