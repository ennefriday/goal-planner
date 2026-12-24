import type { AreaColour } from '@goalwren/domain'
import { AREA_NAMES } from '@goalwren/ui/areas'
import { Chips, FieldError } from '@goalwren/ui/components'
import { useId } from 'react'
import { HEADING } from './step'

type SentenceProps = {
  value: string
  onChange: (value: string) => void
  placeholder: string
  area: AreaColour | null
  error: string
}

/** Where the question is answered in the user's own words. It has the colour of the area the words belong to. */
export function Sentence({ value, onChange, placeholder, area, error }: SentenceProps) {
  const note = useId()
  return (
    <div className="flex flex-col gap-2">
      <textarea
        dir="auto"
        rows={1}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          // One sentence, so Enter goes on. Not while it only finishes a word, as when typing Japanese.
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
          event.preventDefault()
          if (!event.repeat) event.currentTarget.form?.requestSubmit()
        }}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="next"
        aria-labelledby={HEADING}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? note : undefined}
        data-area={area ?? undefined}
        className={`field-sizing-content block max-h-[40dvh] min-h-15 w-full resize-none rounded-md border border-control px-pad-md py-3 font-bold text-heading text-ink leading-snug caret-ink placeholder:font-semibold placeholder:text-muted placeholder:opacity-100 ${area ? 'bg-area-tint' : 'bg-bg'}`}
      />
      <div id={note} className="empty:hidden">
        {error && <FieldError>{error}</FieldError>}
      </div>
    </div>
  )
}

type InAreaProps = {
  areas: readonly AreaColour[]
  value: AreaColour | null
  onChange: (area: AreaColour) => void
}

/** Which of the chosen areas it belongs to, when there are several. */
export const InArea = ({ areas, value, onChange }: InAreaProps) =>
  areas.length > 1 && (
    <Chips
      label="Life area"
      hideLabel
      iconsOnly
      options={areas.map((area) => ({ value: area, label: AREA_NAMES[area], area }))}
      value={value}
      onChange={onChange}
    />
  )
