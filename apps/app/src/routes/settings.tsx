import { SegmentedControl } from '@goalwren/ui/components'
import { createFileRoute } from '@tanstack/react-router'
import { AccountSection } from '../account/section'
import { LockSection } from '../lock/section'
import { RemindersSection } from '../reminders/section'
import { Screen } from '../shell/screen'
import { THEMES, useTheme } from '../theme'
import { TrashSection } from '../trash/section'

export const Route = createFileRoute('/settings')({ component: SettingsScreen })

const LABELS = { system: 'Same as device', light: 'Light', dark: 'Dark' }

function SettingsScreen() {
  const { theme, setTheme } = useTheme()
  return (
    <Screen title="Settings">
      <AccountSection />
      <div className="max-w-md pt-10">
        <SegmentedControl
          label="Theme"
          options={THEMES.map((value) => ({ value, label: LABELS[value] }))}
          value={theme}
          onChange={setTheme}
        />
      </div>
      <RemindersSection />
      <LockSection />
      <TrashSection />
    </Screen>
  )
}
