import { SegmentedControl } from '@goalwren/ui/components'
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
      <div className="max-w-md">
        <SegmentedControl
          label="Theme"
          options={THEMES.map((value) => ({ value, label: LABELS[value] }))}
          value={theme}
          onChange={setTheme}
        />
      </div>
      <RemindersSection />
    </Screen>
  )
}
