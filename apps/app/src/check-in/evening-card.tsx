import type { DayPlan } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { MOODS } from '@goalwren/domain'
import { tapFeedback } from '@goalwren/platform/haptics'
import { Button, IconButton } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useWishes } from '../wishes'
import { EveningLines } from './evening-lines'
import { MoodFace, MoodPicker } from './moods'
import { Opener } from './opener'
import { WELCOME } from './words'

type EveningCardProps = Pick<DayPlan, 'day' | 'checkIn'> & {
  locked: boolean
  onWriting: (writing: boolean) => void
  onPutAway: () => void
}

/** The journal's editor. Plain text, so this compiles without that route. */
const NEW_ENTRY: string = '/journal/new'

/** Five faces. One tap is a whole check-in, and what comes after it is optional. */
export function EveningCard({ day, checkIn, locked, onWriting, onPutAway }: EveningCardProps) {
  const data = useData()
  const { wishes, ask } = useWishes<number>(checkIn)
  const [open, setOpen] = useState(false)
  /** What was there when it opened belongs to the locked journal. What is typed after that is on screen anyway. */
  const [sealed, setSealed] = useState(false)
  const [first, setFirst] = useState(false)
  const faces = useRef<HTMLFieldSetElement>(null)
  /** The user opened or closed it just now, so the focus goes along. */
  const moved = useRef(false)
  const mood = wishes.mood?.value ?? checkIn?.mood ?? null
  const writing = open && mood !== null

  const show = () => {
    if (!open) setSealed(locked && Boolean(checkIn?.win || checkIn?.improve))
    setOpen(true)
  }
  useEffect(() => {
    if (open && moved.current) {
      faces.current?.querySelector<HTMLElement>(':checked')?.focus({ preventScroll: true })
      moved.current = false
    }
  }, [open])

  useEffect(() => {
    if (!writing) return
    onWriting(true)
    return () => onWriting(false)
  }, [writing, onWriting])

  // Whoever picks up the phone next must not find the words on screen.
  useEffect(() => {
    if (!locked) return
    setOpen(false)
    const hide = () => document.hidden && setOpen(false)
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [locked])

  const feel = (value: number) => {
    tapFeedback()
    show()
    void ask('mood', value, async () => {
      const saved = await data.checkIns.saveEvening({ mood: value }, day)
      if (saved.first) setFirst(true)
    })
  }

  if (mood !== null && !open) {
    return (
      <Opener
        quiet
        icon={<MoodFace mood={mood} className="size-5" />}
        onOpen={() => {
          moved.current = true
          show()
        }}
        ref={(node) => {
          if (!node || !moved.current) return
          node.focus({ preventScroll: true })
          moved.current = false
        }}
      >
        <span className="text-muted">
          Today was <span className="font-semibold text-ink">{MOODS[mood - 1]}</span>
        </span>
      </Opener>
    )
  }
  return (
    <div className="max-w-xl rounded-lg bg-surface p-pad-md pt-2">
      {/* As high without the button, so that the faces stay under the finger. */}
      <div className="mb-1 flex min-h-11 items-center justify-between gap-2">
        <h2 className="font-bold text-title">How was today?</h2>
        {mood === null && (
          <div className="-mr-2">
            <IconButton icon={X} label="Put away for today" onClick={onPutAway} />
          </div>
        )}
      </div>
      <MoodPicker ref={faces} label="How was today?" value={mood} onChange={feel} />
      <p role="status" className="text-label text-muted">
        {mood !== null && (
          <span className="block animate-fade-in pt-3">
            {sealed
              ? 'Saved. Your win and the line for tomorrow are locked with your journal.'
              : first
                ? WELCOME
                : 'Saved. Add a line or two if you like.'}
          </span>
        )}
      </p>
      {mood !== null && (
        <div className="flex animate-fade-in flex-col gap-4 pt-4">
          {!sealed && <EveningLines day={day} checkIn={checkIn} />}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <Link
              to={NEW_ENTRY}
              search={{ mood } as never}
              className="pressable -ml-2 inline-flex min-h-13 items-center rounded-sm px-2 font-semibold underline underline-offset-4"
            >
              Write more
            </Link>
            <Button
              onClick={() => {
                moved.current = true
                setOpen(false)
              }}
            >
              Done
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
