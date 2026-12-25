import { pushServer } from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import { hasOwnReminder } from '@goalwren/domain'
import { connect } from '@goalwren/platform/auth'
import { isPushOnly } from '@goalwren/platform/push'
import { remindersSupported } from '@goalwren/platform/reminders'
import { useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { startPush } from '../push/saving'
import { useLookedAt } from '../review/looked-at'
import { answer } from './answer'
import { rememberFirst, useRemindsHere } from './here'
import { putAway, replan, replanNow, startPlanning, stopPlanning } from './replan'
import { handleTaps, useTaps } from './taps'

/** Keeps this device's reminders right while the app is open. Shows nothing. Needs the user's data above it. */
export function Reminders() {
  return remindersSupported() ? <Follow /> : null
}

function Follow() {
  const { userId } = useData()
  useEffect(() => {
    startPlanning()
    const onChange = () => {
      replan()
      // The phone's address may come only after the app was put away again.
      if (document.visibilityState === 'hidden') putAway()
      else replanNow()
    }
    const server = pushServer(connect, isPushOnly() ? 'web' : 'android')
    const stopPush = startPush({ user: userId, server, onChange })
    return () => {
      stopPush()
      stopPlanning()
    }
  }, [userId])
  useFacts()
  useAnswers()
  return null
}

/** Plans again when anything the reminders go by changes, the day or time zone does, or the app comes to the front. */
function useFacts() {
  const day = useToday()
  const visit = useVisit()
  const { value: facts, error } = useLive((data) => data.reminders(), [day, visit])
  const snoozes = useTaps((taps) => taps.snoozes)
  const lookedAt = useLookedAt(({ start }) => start)
  const { isOn } = useRemindsHere()

  useEffect(() => {
    if (facts && hasOwnReminder(facts)) rememberFirst()
    if (error) console.error('Reminders', error)
  }, [facts, error])

  useEffect(() => {
    if (facts && isOn !== undefined) replan(facts, isOn)
  }, [facts, isOn])

  // biome-ignore lint/correctness/useExhaustiveDependencies: what was tapped is planned at once, as the user may leave
  useEffect(() => {
    replan()
    replanNow()
  }, [snoozes, lookedAt])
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
      else putAway()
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
    handleTaps((tap) => answer(tap, data, navigate)).catch((error) =>
      console.error('Reminders', error),
    )
  }, [waiting, data, navigate])
}
