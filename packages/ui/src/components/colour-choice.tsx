import { Check } from 'lucide-react'
import { useId } from 'react'
import { AREAS, type Area, COLOUR_NAMES } from '../areas'
import { AreaBadge } from './area-icon'
import { cx } from './cx'

type CoverProps = {
  /** Read aloud, and shown when a mouse rests on it. */
  label: string
  chosen: boolean
  onChoose: () => void
  /** The group of radio buttons it belongs to. Without one it is a button, for what happens at once. */
  group?: string
}

/** The real control of a choice, invisible over all of what shows it. */
export function Cover({ label, chosen, onChoose, group }: CoverProps) {
  const all = {
    'aria-label': label,
    title: label,
    className: 'absolute inset-0 z-1 size-full cursor-pointer appearance-none outline-none',
  }
  return group ? (
    <input type="radio" name={group} value={label} checked={chosen} onChange={onChoose} {...all} />
  ) : (
    <button type="button" aria-pressed={chosen} onClick={onChoose} {...all} />
  )
}

const Mark = ({ chosen }: { chosen: boolean }) => (
  <Check
    aria-hidden
    className={cx(
      'size-7 shrink-0 transition-[scale,opacity] duration-(--time-pop) ease-pop',
      !chosen && 'scale-50 opacity-0',
    )}
    strokeWidth={3}
  />
)

type ColourChoiceProps = {
  /** Null while it follows something else. */
  value: Area | null
  onChange: (colour: Area) => void
  /** What it follows without a colour of its own. Shown first, in the colour and with the icon of that. */
  follows?: { label: string; area: Area; icon?: string; onChoose: () => void }
  /** Keeps the word "Colour" for screen readers only, when the screen already says it. */
  hideLabel?: boolean
  /** Choosing does its work at once, outside of a form. */
  atOnce?: boolean
}

/** One of the ten colours, or the colour of what something belongs to. */
export function ColourChoice({ value, onChange, follows, hideLabel, atOnce }: ColourChoiceProps) {
  const id = useId()
  const group = atOnce ? undefined : id
  return (
    <fieldset className="min-w-0">
      <legend className={hideLabel ? 'sr-only' : 'mb-2 font-semibold text-label'}>Colour</legend>
      <div className="grid grid-cols-5 gap-pad-sm">
        {follows && (
          <span
            data-area={follows.area}
            className="pressable focus-ring-within col-span-full flex min-h-14 items-center gap-pad-sm rounded-md bg-area-tint p-pad-sm font-semibold"
          >
            <Cover
              label={follows.label}
              chosen={value === null}
              onChoose={follows.onChoose}
              group={group}
            />
            <AreaBadge area={follows.area} icon={follows.icon} />
            <span className="min-w-0 flex-1 break-words pl-1">{follows.label}</span>
            <Mark chosen={value === null} />
          </span>
        )}
        {AREAS.map((key) => (
          <span
            key={key}
            data-area={key}
            className="pressable focus-ring-within relative grid aspect-square forced-color-adjust-none place-items-center rounded-md bg-area text-on-area desk:aspect-[3/2]"
          >
            <Cover
              label={COLOUR_NAMES[key]}
              chosen={value === key}
              onChoose={() => onChange(key)}
              group={group}
            />
            <Mark chosen={value === key} />
          </span>
        ))}
      </div>
    </fieldset>
  )
}
