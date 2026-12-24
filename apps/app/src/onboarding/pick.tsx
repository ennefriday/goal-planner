import type { Area } from '@goalwren/ui/areas'
import { AreaIcon, cx } from '@goalwren/ui/components'
import { Check } from 'lucide-react'
import type { MouseEvent, ReactNode } from 'react'

/** Where the tap was, for the colour to spread from. A keyboard has no place, so it starts in the middle. */
function markPlace({ currentTarget, clientX, clientY, detail }: MouseEvent<HTMLElement>) {
  const box = currentTarget.getBoundingClientRect()
  const [x, y] = detail === 0 ? ['50%', '50%'] : [clientX - box.left, clientY - box.top]
  for (const [name, value] of Object.entries({ '--x': x, '--y': y })) {
    currentTarget.style.setProperty(name, typeof value === 'number' ? `${value}px` : value)
  }
}

type PickProps = {
  area: Area
  chosen: boolean
  onPick: () => void
  /** The icon above the words, not beside them. */
  tall?: boolean
  children: ReactNode
}

/** A pale tile that fills with its colour when it is chosen. Its icon then turns into a tick. */
export const Pick = ({ area, chosen, onPick, tall, children }: PickProps) => (
  <button
    type="button"
    data-area={area}
    aria-pressed={chosen}
    onClick={(event) => {
      markPlace(event)
      onPick()
    }}
    className={cx(
      'pressable isolate flex w-full overflow-hidden bg-area-tint text-left font-bold leading-tight',
      tall
        ? 'h-full min-h-19 flex-col justify-between gap-2 rounded-lg p-3'
        : 'min-h-14 items-center gap-3 rounded-md px-pad-md py-3',
      chosen ? 'text-on-area' : 'text-ink',
    )}
  >
    <span aria-hidden data-on={chosen || undefined} className="spread -z-1">
      <span />
    </span>
    <span aria-hidden data-on={chosen || undefined} className="turns shrink-0">
      <AreaIcon area={area} />
      <Check className="size-6" strokeWidth={2.8} />
    </span>
    <span className="min-w-0 max-w-full break-words">{children}</span>
  </button>
)
