/** What each notification says. Every text is listed in docs/NOTIFICATIONS.md. */
import {
  dateWords,
  daysBetween,
  dayWords,
  type PlannedReminder,
  type ReminderPart,
  spanWords,
  timeWords,
} from '@goalwren/domain'
import type { Reminder } from '@goalwren/platform/reminders'

type Words = { title: string; body: string }
type Come = Pick<PlannedReminder, 'kind' | 'on' | 'date' | 'time'>

const NAMED = 3
/** What comes first when several things are one. */
const ORDER = ['general', 'morning', 'goal', 'milestone', 'evening', 'review']

/** A planned reminder as it will read on the phone. */
export function toReminder(planned: PlannedReminder, locale?: string): Reminder {
  const { id, at, parts, ...come } = planned
  const slots = parts.map(({ type, id, day, time }) => ({ type, ...(id && { id }), day, time }))
  return { id, at, slots, ...wordsFor(parts, come, locale) }
}

function wordsFor(parts: readonly ReminderPart[], come: Come, locale?: string): Words {
  const [first, ...others] = parts
  if (first && others.length === 0) return oneThing(first, come, locale)
  const own = parts
    .filter(({ type }) => ORDER.includes(type))
    .sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type))
  if (own.length < parts.length) {
    const open = parts.filter(({ type }) => type === 'general' || !ORDER.includes(type))
    const rest = own.filter(({ type }) => type !== 'general')
    return {
      title: 'After your quiet hours',
      body: text(openWords(open, come.on, locale), says(rest)),
    }
  }
  const [top] = own
  if (!top || top.inDays !== undefined) return datesAnd(own)
  const { title, body } = oneThing(top, come, locale)
  const isOneHabit = top.type === 'general' && top.names.length === 1 && top.day === come.on
  return { title, body: text(isOneHabit ? 'Still open' : body, says(own.slice(1))) }
}

function oneThing(part: ReminderPart, come: Come, locale?: string): Words {
  const { type, names, day, late = 0, inDays = 0 } = part
  const [name = ''] = names
  const count = names.length
  switch (type) {
    case 'habit':
    case 'routine':
      return { title: name, body: openHabit(part, come, locale) }
    case 'general': {
      const from = day < come.on ? ` from ${earlier(day, come.on, locale)}` : ''
      if (count === 1) return { title: name, body: `Still open${from || ' today'}.` }
      return {
        title: from ? `${count} habits open${from}` : `${count} habits still open`,
        body: text(list(names)),
      }
    }
    case 'task':
      return { title: name, body: dueTask(part, come, locale) }
    case 'morning': {
      const others =
        late > 0 && `And ${late} from ${late === 1 ? 'an earlier day' : 'earlier days'}`
      if (count === 1) return { title: name, body: text('Due today', others) }
      if (count > 1) return { title: `${count} tasks due today`, body: text(list(names), others) }
      return late === 1
        ? { title: '1 task still open', body: 'From an earlier day. Do it, move it or let it go.' }
        : {
            title: `${late} tasks still open`,
            body: 'From earlier days. Do them, move them or let them go.',
          }
    }
    case 'goal':
    case 'milestone':
      return { title: name, body: `Your ${type} is due ${inWords(inDays)}.` }
    case 'evening':
      return { title: 'How was today?', body: 'One tap on a face is enough.' }
    case 'review':
      return { title: 'Your week', body: 'Take a short look back.' }
    case 'paused':
      return { title: 'Reminders are paused', body: 'Until you open Goalwren.' }
  }
}

function openHabit({ day, time }: ReminderPart, { kind, on }: Come, locale?: string): string {
  if (day < on) return `Still open from ${earlier(day, on, locale)}.`
  if (kind === 'first') return 'It’s time.'
  if (kind === 'follow_up') return 'Still open today.'
  if (kind === 'snooze') return 'Snoozed earlier. Still open.'
  return `Set for ${timeWords(time, locale)}. Still open.`
}

function dueTask({ due }: ReminderPart, { kind, date, time }: Come, locale?: string): string {
  if (kind === 'snooze') return 'Snoozed earlier. Still open.'
  if (!due) return 'You set this reminder.'
  const isToday = due.day === date
  if (isToday && due.time === time) return 'It’s time.'
  const isPast = due.day < date || (isToday && due.time !== null && due.time < time)
  const days = daysBetween(date, due.day)
  const said = dateWords(due.day, date, locale)
  const day = Math.abs(days) <= 1 ? said.toLowerCase() : said
  const clock = due.time ? ` at ${timeWords(due.time, locale)}` : ''
  return `${isPast ? 'Was due' : 'Due'} ${day}${clock}.`
}

/** Only dates of goals and milestones, and what may come with them. */
function datesAnd(own: ReminderPart[]): Words {
  const dates = own.filter(({ inDays }) => inDays !== undefined)
  const rest = says(own.filter((part) => !dates.includes(part)))
  const [first] = dates
  if (first && dates.length === 1) {
    const { title, body } = oneThing(first, { kind: 'first', on: '', date: '', time: '' })
    return { title, body: text(body, rest) }
  }
  return { title: `${dates.length} dates coming up`, body: text(dateList(dates), rest) }
}

/** The app's own things as sentences, for after something else. */
function says(own: ReminderPart[]): string {
  const dates = own.filter(({ inDays }) => inDays !== undefined)
  const sentences = own.map((part) => {
    if (part === dates[0]) return `Goal dates: ${dateList(dates)}`
    if (part.type === 'evening') return 'How was today?'
    if (part.type === 'review') return 'Your week is ready to look back on'
    return part.type === 'morning' && morningWords(part)
  })
  return text(...sentences)
}

function morningWords({ names, late = 0 }: ReminderPart): string {
  const from = late === 1 ? 'an earlier day' : 'earlier days'
  if (names.length === 0) return `${late} ${late === 1 ? 'task' : 'tasks'} still open from ${from}`
  return text(`Due today: ${list(names)}`, late > 0 && `And ${late} from ${from}`)
}

/** "Paint and Exam today, Run in 7 days" */
function dateList(dates: ReminderPart[]): string {
  const days = [...new Set(dates.map(({ inDays = 0 }) => inDays))].sort((a, b) => a - b)
  return days
    .map((day) => {
      const names = dates.filter(({ inDays }) => inDays === day).flatMap(({ names }) => names)
      return `${list(names)} ${inWords(day)}`
    })
    .join(', ')
}

/** "Open from yesterday: Stretch. Still open: Pray and Fly." A task isn't of a day, as a habit is. */
function openWords(open: ReminderPart[], on: string, locale?: string): string {
  const isOf = ({ type, day }: ReminderPart) => (type !== 'task' && day < on ? day : on)
  const days = [...new Set(open.map(isOf))].sort()
  return text(
    ...days.map((day) => {
      const names = [...new Set(open.filter((part) => isOf(part) === day).flatMap((p) => p.names))]
      const label = day === on ? 'Still open' : `Open from ${earlier(day, on, locale)}`
      return `${label}: ${list(names)}`
    }),
  )
}

const inWords = (days: number) =>
  days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${spanWords(days)}`

const earlier = (day: string, on: string, locale?: string) =>
  daysBetween(day, on) === 1 ? 'yesterday' : dayWords(day, { weekday: 'long' }, locale)

function list(names: readonly string[]): string {
  const more = names.length - NAMED
  const shown = more > 0 ? [...names.slice(0, NAMED), `${more} more`] : names
  return new Intl.ListFormat('en-GB').format(shown)
}

/** Sentences after each other. A name may already end with a mark. */
const text = (...sentences: (string | false)[]): string =>
  sentences
    .filter((each) => each !== false && each !== '')
    .map((each) => (/[.!?…]$/.test(String(each)) ? each : `${each}.`))
    .join(' ')
