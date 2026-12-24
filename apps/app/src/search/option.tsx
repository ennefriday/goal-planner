import { addedEntries, cx } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { CornerDownLeft } from 'lucide-react'
import type { ReactNode } from 'react'

export type Choice = {
  /** Tells the lines apart, and names a line for what was opened last. */
  key: string
  content: ReactNode
  /** What choosing it does besides going to `to`. */
  run: () => void
  to?: string
  /** Takes the search's own step of the history, so that Back doesn't come back to it. */
  replace?: boolean
}

export const optionId = (key: string) => `found-${key.replaceAll(/[^a-z0-9-]/gi, '-')}`

type OptionProps = { choice: Choice; chosen: boolean; onPoint: () => void }

/** One line to choose: a link where it has an address, so that it behaves like one. The field keeps the focus. */
export function Option({ choice, chosen, onPoint }: OptionProps) {
  const { key, content, run, to, replace } = choice
  const shared = {
    id: optionId(key),
    role: 'option',
    'aria-selected': chosen,
    tabIndex: -1,
    onPointerMove: onPoint,
    className: cx(
      'group pressable flex min-h-13 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left',
      chosen && 'bg-surface',
    ),
    children: (
      <>
        {content}
        <CornerDownLeft
          aria-hidden
          className="size-4 shrink-0 translate-x-1 text-muted opacity-0 transition-[opacity,translate] duration-(--time-tick) ease-out group-aria-selected:translate-x-0 group-aria-selected:opacity-100 [@media(hover:none)]:hidden"
          strokeWidth={2.4}
        />
      </>
    ),
  }
  return to ? (
    <Link {...shared} to={to} replace={replace && addedEntries() > 0} onClick={run} />
  ) : (
    <button {...shared} type="button" onClick={run} />
  )
}
