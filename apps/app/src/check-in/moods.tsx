import { MOODS } from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import { Angry, Frown, Laugh, type LucideIcon, Meh, Smile } from 'lucide-react'
import { type RefObject, useId } from 'react'

const FACES: readonly LucideIcon[] = [Angry, Frown, Meh, Smile, Laugh]

/** The face of a mood from 1 to 5. The words stay beside it. */
export function MoodFace({ mood, className }: { mood: number; className?: string }) {
  const Face = FACES[mood - 1] ?? Meh
  return <Face aria-hidden className={cx('shrink-0', className)} strokeWidth={2} />
}

type MoodPickerProps = {
  label: string
  value: number | null
  onChange: (mood: number) => void
  ref?: RefObject<HTMLFieldSetElement | null>
}

/** Five faces with their words. Real radio buttons lie over them. */
export function MoodPicker({ label, value, onChange, ref }: MoodPickerProps) {
  const name = useId()
  return (
    <fieldset ref={ref} className="min-w-0">
      <legend className="sr-only">{label}</legend>
      <div className="mood-grid">
        {MOODS.map((word, index) => (
          <label
            key={word}
            className="group choice pressable focus-ring-within flex min-h-17 flex-col items-center justify-center gap-1 rounded-md bg-bg px-0.5 py-2 text-center font-semibold text-label has-checked:bg-primary has-checked:text-on-primary"
          >
            <input
              type="radio"
              name={name}
              value={index + 1}
              checked={value === index + 1}
              onChange={() => onChange(index + 1)}
              className="absolute inset-0 z-1 size-full cursor-pointer appearance-none outline-none"
            />
            <MoodFace
              mood={index + 1}
              className="size-7 transition-[scale] duration-(--time-pop) ease-pop group-has-checked:scale-118"
            />
            <span className="first-letter:uppercase">{word}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
