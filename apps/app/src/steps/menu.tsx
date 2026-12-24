import { cx, IconButton, useBackToClose } from '@goalwren/ui/components'
import { Ellipsis, FolderInput, type LucideIcon, Trash2 } from 'lucide-react'
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'

export interface MenuItem {
  label: string
  icon: LucideIcon
  onSelect: () => void
  /** Draws a thin line above it. */
  apart?: boolean
}

export const MOVE = { icon: FolderInput, apart: true }
export const DELETE = { label: 'Delete', icon: Trash2 }

/** Everything that can be done with one item, behind one button. */
export function Menu({ label, items }: { label: string; items: readonly MenuItem[] }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const id = useId()
  const close = () => setOpen(false)
  useBackToClose(open, close)

  useEffect(() => {
    if (open) list.current?.querySelector('button')?.focus()
  }, [open])

  const select = (item: MenuItem) => {
    close()
    // A sheet gives focus back to whatever had it, so the button has to have it first.
    button.current?.focus()
    item.onSelect()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const all = [...(list.current?.querySelectorAll('button') ?? [])]
    const now = all.indexOf(document.activeElement as HTMLButtonElement)
    const to = { ArrowDown: now + 1, ArrowUp: now - 1, Home: 0, End: -1 }[event.key]
    if (to !== undefined) {
      event.preventDefault()
      all.at(to % all.length)?.focus()
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault()
      close()
      button.current?.focus()
    }
  }

  return (
    <div className="relative">
      <IconButton
        ref={button}
        icon={Ellipsis}
        label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      />
      {open && (
        <>
          {/* A tap beside the menu closes it, and does nothing else. */}
          <div aria-hidden onPointerDown={close} className="fixed inset-0 z-20" />
          <div
            ref={list}
            id={id}
            role="menu"
            aria-label={label}
            data-raised
            onKeyDown={onKeyDown}
            className="absolute top-full right-0 z-20 mt-1 max-h-[70dvh] w-max min-w-[min(14rem,100vw-32px)] max-w-[calc(100vw-32px)] animate-rise-in overflow-y-auto overscroll-contain rounded-md bg-bg p-1.5 shadow-float"
          >
            {items.map((item) => (
              <div
                key={item.label}
                role="none"
                className={cx(item.apart && 'mt-1.5 border-line border-t pt-1.5')}
              >
                <button
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  onClick={() => select(item)}
                  className="pressable flex min-h-12 w-full items-center gap-3 rounded-sm px-3 py-2 text-left font-semibold -outline-offset-3"
                >
                  <item.icon aria-hidden className="size-5 shrink-0" strokeWidth={2} />
                  <span className="min-w-0 break-words">{item.label}</span>
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
