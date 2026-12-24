import type { DayPlan } from '@goalwren/data'
import { checkInCard } from '@goalwren/domain'
import { Glide } from '@goalwren/ui/components'
import { lazy, memo, Suspense, useEffect, useState } from 'react'
import { useJournalLock } from '../lock/use-journal-lock'
import { EveningCard } from './evening-card'
import { MorningCard } from './morning-card'
import { usePartOfDay } from './use-part-of-day'
import { usePutAway } from './use-put-away'
import { WELCOME } from './words'

const load = () => import('./choose-sheet')
const ChooseSheet = lazy(async () => ({ default: (await load()).ChooseSheet }))

type CheckInProps = {
  plan: DayPlan
  /** Is the user writing the evening's lines? The floating button then makes room. */
  onWriting: (writing: boolean) => void
}

/**
 * The check-in at the top of Today: one question, and one quiet line once it is answered. It draws only what the
 * day already brought, so Today never waits for it, and a tick doesn't draw it again.
 */
export const CheckIn = memo(function CheckIn({ plan, onWriting }: CheckInProps) {
  const { day, checkIn, tasks } = plan
  const part = usePartOfDay(day)
  const { locked } = useJournalLock()
  const { away, putAway } = usePutAway(day)
  const [sheet, setSheet] = useState<{ open: boolean; key: number }>()
  const [first, setFirst] = useState(false)
  const card = checkInCard(part, checkIn, away)
  const improve = locked ? null : plan.improve
  const morning = card?.half === 'morning'

  useEffect(() => {
    if (!morning) return
    // If this fails, opening the sheet tries again.
    const timer = setTimeout(() => load().catch(() => {}), 1000)
    return () => clearTimeout(timer)
  }, [morning])

  return (
    <>
      <Glide by={card ? `${card.half} ${card.done}` : ''}>
        {card && (
          <section aria-label="Check-in" data-glide="check-in" className="pb-6">
            {morning ? (
              <>
                <MorningCard
                  tasks={tasks}
                  done={card.done}
                  improve={improve}
                  onOpen={() => setSheet((last) => ({ open: true, key: (last?.key ?? 0) + 1 }))}
                  onPutAway={() => putAway('morning')}
                />
                <p role="status" className="text-label text-muted">
                  {first && !sheet?.open && (
                    <span className="block animate-fade-in pt-1">{WELCOME}</span>
                  )}
                </p>
              </>
            ) : (
              <EveningCard
                day={day}
                checkIn={checkIn}
                locked={locked}
                onWriting={onWriting}
                onPutAway={() => putAway('evening')}
              />
            )}
          </section>
        )}
      </Glide>
      {/* On its own, so that it stays open when the morning ends. */}
      {sheet && (
        <Suspense>
          <ChooseSheet
            key={sheet.key}
            open={sheet.open}
            onClose={() => setSheet({ ...sheet, open: false })}
            onFirst={() => setFirst(true)}
            plan={plan}
            improve={improve}
          />
        </Suspense>
      )}
    </>
  )
})
