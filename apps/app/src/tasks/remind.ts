import type { Data } from '@goalwren/data'
import { useLive, useToday } from '@goalwren/data/react'
import {
  dueWords,
  type RemindingTask,
  type RemindPlan,
  remindFor,
  remindPlan,
} from '@goalwren/domain'
import { offerReminders } from '../reminders/replan'

export const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

/** A change with what it means for the reminder and the time, so that the form shows at once what will be saved. */
export function withRemind<T extends Partial<RemindingTask>>(before: RemindingTask, change: T): T {
  const full = { ...change, ...(change.dueDate === null && { dueTime: null }) }
  return { ...full, ...remindFor(before, full, new Date(), zone()) }
}

/** When the reminder of a task will really come, and how the closed line says it. */
export function useRemindPlan(task: RemindingTask): { plan?: RemindPlan; words: string } {
  const today = useToday()
  const { value: settings } = useLive((data) => data.notificationSettings.all(), [])
  if (!today || !settings) return { words: '' }
  const plan = remindPlan(task, settings, new Date(), zone())
  return { plan, words: wordsOf(plan, today) }
}

function wordsOf(plan: RemindPlan, today: string): string {
  switch (plan.kind) {
    case 'none':
      return 'Off'
    case 'switched-off':
      return 'Off in Settings'
    case 'passed':
      return 'Already passed'
    case 'every-morning':
      return 'With the morning ones'
    case 'comes':
      return dueWords(plan.day, plan.time, today)
  }
}

/** After saving a task that will remind. The phone asks to allow it the first time only. Nothing waits for it. */
export async function offerFor(data: Data, task: RemindingTask) {
  const settings = await data.notificationSettings.all()
  if (remindPlan(task, settings, new Date(), zone()).kind === 'comes') await offerReminders()
}
