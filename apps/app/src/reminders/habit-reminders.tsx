import { InputError } from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import { remindersSupported } from '@goalwren/platform/reminders'
import { toast } from '@goalwren/ui/components'
import { useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { replan, replanNow, startPlanning, stopPlanning } from './replan'
import { handleTaps, useTaps } from './taps'

/** Keeps this phone's reminders right while the app is open. Shows nothing. Needs the user's data above it. */
export function HabitReminders() {
  return remindersSupported() ? <Follow /> : null
}

function Follow() {
  useEffect(() => {
    startPlanning()
    return stopPlanning
  }, [])
  useFacts()
  useAnswers()
  return null
}

/** Plans again when the habits or routines change, the day or time zone does, or the app comes to the front. */
function useFacts() {
  const day = useToday()
  const visit = useVisit()
  const { value: facts, error } = useLive((data) => data.reminders(), [day, visit])
  const snoozes = useTaps((taps) => taps.snoozes)

  useEffect(() => {
    if (facts) replan(facts)
    if (error) console.error('Reminders', error)
  }, [facts, error])

  // biome-ignore lint/correctness/useExhaustiveDependencies: a snooze is planned at once, as the user may leave
  useEffect(() => {
    replan()
    replanNow()
  }, [snoozes])
}

/** Changes each time the app comes to the front, and when the phone's time zone does. */
function useVisit() {
  const [visit, setVisit] = useState({ count: 0, zone: '' })
  useEffect(() => {
    const look = (arrived: boolean) => {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
      setVisit((last) => (arrived || last.zone !== zone ? { count: last.count + 1, zone } : last))
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') look(true)
      else replanNow()
    }
    const timer = setInterval(() => look(false), 30_000)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])
  return visit
}

/** Does what was tapped on a reminder, also when that tap opened the app. */
function useAnswers() {
  const data = useData()
  const navigate = useNavigate()
  const waiting = useTaps((taps) => taps.waiting)

  useEffect(() => {
    if (waiting.length === 0) return
    handleTaps(async ({ action, slot }) => {
      if (action === 'open') {
        const { routineId: id, day } = slot
        if (id) {
          const search = day === (await data.today()) ? {} : { day }
          await navigate({ to: '/routines/$id', params: { id }, search })
        } else await navigate({ to: '/' })
        return
      }
      if (!slot.habitId) return
      try {
        await data.habits.tick(slot.habitId, slot.day)
      } catch (error) {
        // The habit was deleted or paused since. The user has to know that it wasn't ticked.
        if (!(error instanceof InputError)) throw error
        toast(error.message)
      }
    }).catch((error) => console.error('Reminders', error))
  }, [waiting, data, navigate])
}
