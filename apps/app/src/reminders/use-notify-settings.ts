import { useData, useLive } from '@goalwren/data/react'
import type { NotifySettings, NotifyType, QuietHours } from '@goalwren/domain'
import { useWishes } from '../wishes'

type Patch = { enabled?: boolean; time?: string; followUps?: number }
type Wished = Patch & { quiet?: QuietHours | null }

/** Every notification setting, and how to change it. A choice shows at once, and is taken back if saving fails. */
export function useNotifySettings() {
  const { notificationSettings } = useData()
  const { value: saved, error } = useLive((data) => data.notificationSettings.all(), [])
  const { wishes, ask } = useWishes<Wished>(saved)
  const wished = (type: NotifyType | 'all') => wishes[type]?.value

  const settings: NotifySettings | undefined = saved && {
    ...saved,
    ...wished('all'),
    ...wishes.quiet?.value,
    habits: { ...saved.habits, ...wished('habits') },
    tasks: { ...saved.tasks, ...wished('tasks') },
    morning: { ...saved.morning, ...wished('morning') },
    deadlines: { ...saved.deadlines, ...wished('deadlines') },
    evening: { ...saved.evening, ...wished('evening') },
    review: { ...saved.review, ...wished('review') },
  }
  return {
    settings,
    error,
    update: (type: NotifyType | 'all', patch: Patch) =>
      void ask(type, { ...wished(type), ...patch }, () => notificationSettings.update(type, patch)),
    setQuiet: (quiet: QuietHours | null) =>
      void ask('quiet', { quiet }, () => notificationSettings.setQuiet(quiet)),
  }
}

export type ChangeSettings = Pick<ReturnType<typeof useNotifySettings>, 'update' | 'setQuiet'>
