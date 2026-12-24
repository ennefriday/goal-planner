import type { LucideIcon } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import type { Area } from '../areas'
import { AreaBadge } from './area-icon'
import { cx } from './cx'

/* Real radio buttons and checkboxes sit invisibly on top of each option. The browser then gives
   us arrow keys, form behaviour and screen-reader words for free. */
const HIDDEN_INPUT = 'absolute inset-0 z-1 size-full cursor-pointer appearance-none outline-none'
const OPTION =
  'choice pressable focus-ring-within flex min-h-11 items-center justify-center gap-2 py-2 text-center font-semibold text-ink has-checked:bg-primary has-checked:text-on-primary'

export type Option<T extends string> = {
  value: T
  label: string
  icon?: LucideIcon
  /** Shows this life area's colour and icon in front of the label. */
  area?: Area
  areaIcon?: string
}

type GroupProps<T extends string> = {
  label: string
  /** Keeps the label for screen readers only, when the screen already says it. */
  hideLabel?: boolean
  options: readonly Option<T>[]
}

const legendClass = (hidden?: boolean) =>
  hidden ? 'sr-only' : 'mb-2 font-semibold text-label text-ink'

type SegmentedControlProps<T extends string> = GroupProps<T> & {
  value: T
  onChange: (value: T) => void
}

/** Two to four views or settings where exactly one is on. */
export function SegmentedControl<T extends string>({
  label,
  hideLabel,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const name = useId()
  return (
    <fieldset className="min-w-0">
      <legend className={legendClass(hideLabel)}>{label}</legend>
      <div className="flex flex-wrap gap-1 rounded-md bg-surface p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className={cx(
              OPTION,
              'min-w-fit flex-1 basis-0 rounded-sm px-3 max-[22rem]:px-2 max-[22rem]:text-label',
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className={HIDDEN_INPUT}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

type ChipsProps<T extends string> = GroupProps<T> & {
  /** Shares one line equally, for short options such as weekdays. */
  equal?: boolean
  /** Equal columns, as many as fit, for a few options of about the same length. */
  columns?: boolean
  /** Shows only the icons. The labels are still read aloud. */
  iconsOnly?: boolean
} & (
    | { multiple?: false; value: T | null; onChange: (value: T) => void }
    | { multiple: true; value: readonly T[]; onChange: (value: T[]) => void }
  )

/** A short list to pick one or several from, such as weekdays or a life area. */
export function Chips<T extends string>(props: ChipsProps<T>) {
  const { label, hideLabel, options, value, equal, columns, iconsOnly } = props
  const name = useId()
  const toggle = (option: T) => {
    if (!props.multiple) return props.onChange(option)
    const on = props.value.includes(option)
    // Kept in the order of the options, not the order of tapping.
    props.onChange(
      options.map((o) => o.value).filter((v) => (v === option ? !on : props.value.includes(v))),
    )
  }
  return (
    <fieldset className="min-w-0">
      <legend className={legendClass(hideLabel)}>{label}</legend>
      <div
        className={cx(
          equal
            ? 'grid auto-cols-fr grid-flow-col gap-1 max-[22rem]:grid-flow-row max-[22rem]:grid-cols-4'
            : columns
              ? 'grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2'
              : 'flex flex-wrap gap-2',
        )}
      >
        {options.map((option) => (
          <label
            key={option.value}
            className={cx(
              OPTION,
              'rounded-sm bg-surface',
              equal ? 'min-w-0 px-0.5' : iconsOnly ? 'px-2' : 'px-pad-md',
            )}
          >
            <input
              type={props.multiple ? 'checkbox' : 'radio'}
              name={name}
              value={option.value}
              checked={props.multiple ? props.value.includes(option.value) : option.value === value}
              onChange={() => toggle(option.value)}
              className={HIDDEN_INPUT}
            />
            {option.area && <AreaBadge area={option.area} icon={option.areaIcon} size="sm" />}
            {option.icon && <option.icon aria-hidden className="size-5 shrink-0" strokeWidth={2} />}
            <span className={iconsOnly ? 'sr-only' : 'min-w-0 break-words'}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

type SwitchProps = {
  label: string
  help?: string
  /** In front of the name. It gives a small pop when switched on. */
  icon?: LucideIcon
  /** One more control on the line, such as a time. */
  aside?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

/** A setting that is on or off and applies at once. The whole line can be tapped. */
export function Switch({
  label,
  help,
  icon: Icon,
  aside,
  checked,
  onChange,
  disabled,
}: SwitchProps) {
  const id = useId()
  return (
    // With large text, the controls take a line of their own.
    <div className="group/switch relative flex min-h-13 flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-md py-2 outline-ink outline-offset-2 has-[[role=switch]:focus-visible]:outline-3">
      <span
        className={cx('flex min-w-0 flex-1 items-center gap-3', Icon ? 'basis-32' : 'basis-24')}
      >
        {Icon && (
          <Icon
            aria-hidden
            className="size-5 shrink-0 scale-85 text-muted transition-transform duration-(--time-pop) ease-pop group-has-[[role=switch]:checked]/switch:scale-100 group-has-[[role=switch]:checked]/switch:text-ink"
            strokeWidth={2}
          />
        )}
        <span className="min-w-0 break-words">
          <span className={cx('block font-semibold', disabled && 'text-muted')}>{label}</span>
          {help && (
            <span id={id} className="block text-label text-muted">
              {help}
            </span>
          )}
        </span>
      </span>
      <span className="ml-auto flex flex-wrap items-center justify-end gap-3">
        {/* Above the switch, which covers the whole line. */}
        {aside && <span className="relative z-2">{aside}</span>}
        <input
          type="checkbox"
          // biome-ignore lint/a11y/useAriaPropsForRole: a real checkbox already reports checked
          role="switch"
          aria-label={label}
          aria-describedby={help ? id : undefined}
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          className={cx(HIDDEN_INPUT, 'peer disabled:cursor-default')}
        />
        <span
          aria-hidden
          className="relative h-8 w-13 shrink-0 rounded-full border-2 border-control before:absolute before:top-1 before:left-1 before:size-5 before:rounded-full before:bg-control before:transition-transform before:duration-(--time-tick) before:ease-out peer-checked:border-primary peer-checked:bg-primary peer-checked:before:translate-x-5 peer-checked:before:bg-on-primary peer-disabled:opacity-40"
        />
      </span>
    </div>
  )
}
