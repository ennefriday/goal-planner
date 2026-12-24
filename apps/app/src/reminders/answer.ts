import { type Data, InputError } from '@goalwren/data'
import { type Day, dayOf, weekToReview } from '@goalwren/domain'
import { canBeDone } from '@goalwren/platform/reminders'
import { toast } from '@goalwren/ui/components'
import type { UseNavigateResult } from '@tanstack/react-router'
import { startEvening } from '../check-in/use-part-of-day'
import { bringBack } from '../check-in/use-put-away'
import { milestonePath } from '../search/paths'
import type { Tap } from './taps'

type Go = UseNavigateResult<string>

/** Does what was tapped on a notification. */
export async function answer(tap: Tap, data: Data, go: Go): Promise<void> {
  if (tap.action === 'open') return open(tap, data, go)
  const [slot] = tap.slots
  if (!slot?.id || !canBeDone(slot)) return
  try {
    if (slot.type === 'habit') await data.habits.tick(slot.id, slot.day)
    // Done on the day of the tap, also when the data opens after it is over.
    else await data.tasks.complete(slot.id, await userDay(data, tap.tapped))
  } catch (error) {
    // It was deleted or paused since. The user has to know that it wasn't ticked.
    if (!(error instanceof InputError)) throw error
    toast(error.message)
  }
}

const userDay = async (data: Data, moment: string): Promise<Day> => {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
  return dayOf(new Date(moment), timeZone, (await data.profile.get()).dayEndsAt)
}

async function open({ slots, at }: Tap, data: Data, go: Go): Promise<void> {
  const today = await data.today()
  const [slot, ...others] = slots
  const id = others.length === 0 ? slot?.id : undefined
  if (slot && id) {
    if (slot.type === 'routine') {
      const search = slot.day === today ? {} : { day: slot.day }
      return go({ to: '/routines/$id', params: { id }, search })
    }
    if (slot.type === 'task') return go({ to: '/goals/tasks', search: { task: id } })
    if (slot.type === 'goal') return go({ to: '/goals/$id', params: { id } })
    if (slot.type === 'milestone') return go({ to: milestonePath(id) })
  }
  if (slot?.type === 'review' && others.length === 0) {
    const { weekStart } = await data.profile.get()
    if (weekToReview(today, 'evening', weekStart)?.end !== slot.day) toast('That week is over')
    return go({ to: '/review' })
  }
  if (slots.every(({ type }) => type === 'goal' || type === 'milestone'))
    return go({ to: '/goals' })

  const evening = slots.find(({ type }) => type === 'evening')
  if (evening && evening.day !== today) toast('That day is over')
  else if (evening) {
    startEvening(today)
    bringBack(today, 'evening')
  }
  await go({ to: '/', search: await heldFrom(slots, await userDay(data, at)) })
  scrollTo({ top: 0 })
}

/** The night held back what was open on the evening before, so that is the day to look at. */
async function heldFrom(slots: Tap['slots'], cameOn: Day): Promise<{ day?: Day }> {
  const [day, ...others] = new Set(slots.map((slot) => slot.day))
  const isOfADay = slots.every(({ type }) => type === 'habit' || type === 'general')
  return day && others.length === 0 && isOfADay && day < cameOn ? { day } : {}
}
