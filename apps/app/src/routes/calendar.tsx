import { type Day, isInCalendar, parseDay } from '@goalwren/domain'
import { createFileRoute } from '@tanstack/react-router'
import { CalendarPage } from '../calendar/page'

export const Route = createFileRoute('/calendar')({
  // The address keeps the view and the day, for coming back from an item. Without them it is this month and today.
  validateSearch: ({ view, on }): { view?: 'week' | undefined; on?: Day | undefined } => {
    const day = parseDay(on)
    return {
      view: view === 'week' ? view : undefined,
      on: day && isInCalendar(day) ? day : undefined,
    }
  },
  component: CalendarPage,
})
