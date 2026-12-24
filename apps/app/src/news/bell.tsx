import { useLive } from '@goalwren/data/react'
import type { Day } from '@goalwren/domain'
import { iconButtonClass } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { Bell } from 'lucide-react'
import { useEffect, useState } from 'react'
import { usePartOfDay } from '../check-in/use-part-of-day'
import { useKept } from '../kept'
import './news.css'

/** The bell has rung for the dot that is showing, so coming back to Today doesn't ring it again. */
let hasRung = false

/** The way to what is new, with a dot when something is. */
export function NewsBell({ today }: { today: Day }) {
  const unseen = useUnseen(today)
  const [ring, setRing] = useState(false)

  useEffect(() => {
    if (unseen === undefined) return
    if (unseen && !hasRung) setRing(true)
    hasRung = unseen
  }, [unseen])

  const name = unseen ? 'News, something new' : 'News'
  return (
    <Link
      to="/news"
      aria-label={name}
      title={name}
      data-ring={ring || undefined}
      className={`news-bell relative ${iconButtonClass}`}
    >
      <Bell aria-hidden className="size-6" strokeWidth={2} />
      {unseen && (
        <span
          data-dot
          aria-hidden
          className="news-dot absolute top-2 right-2 size-2.5 rounded-full bg-primary ring-2 ring-bg"
        />
      )}
    </Link>
  )
}

/** Asked once the day itself has been drawn, so it never holds Today up. Undefined until it is known. */
function useUnseen(today: Day): boolean | undefined {
  const part = usePartOfDay(today)
  const [drawn, setDrawn] = useState(false)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => setDrawn(true))
    })
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [])
  const { value, error } = useLive(
    async (data) => (drawn ? data.news.unseen() : null),
    [drawn, today, part],
  )
  useEffect(() => {
    if (error) console.error('News', error)
  }, [error])
  return useKept(value) ?? undefined
}
