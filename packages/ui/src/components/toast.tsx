import { X } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { IconButton } from './button'
import { cx } from './cx'
import { sinkAway } from './motion'

type Message = {
  text: string
  /** Shows an Undo button. The message then stays longer. */
  onUndo?: () => void
}
type Shown = Message & { id: number }

/** Long enough to read, and to reach Undo. The clock stops under a finger, mouse or focus. */
const STAY = 5000
const STAY_WITH_UNDO = 10000

let current: Shown | null = null
let lastId = 0
const listeners = new Set<() => void>()

function show(next: Shown | null) {
  current = next
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Says something happened. A new message replaces the one on screen. */
export function toast(text: string, options: Omit<Message, 'text'> = {}) {
  show({ ...options, text, id: ++lastId })
}

export function dismissToast() {
  show(null)
}

/** Shows the messages. Put it once in the app, near the root. */
export function Toaster() {
  const message = useSyncExternalStore(subscribe, () => current)
  const [held, setHeld] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const before = useRef<Element>(null)

  // The clock starts again after a pause, which only ever gives more time.
  useEffect(() => {
    if (!message || held) return
    let timer: ReturnType<typeof setTimeout>
    const run = () => {
      clearTimeout(timer)
      if (!document.hidden) timer = setTimeout(dismissToast, message.onUndo ? STAY_WITH_UNDO : STAY)
    }
    run()
    document.addEventListener('visibilitychange', run)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', run)
    }
  }, [message, held])

  // F8 jumps to the message, so Undo doesn't sit behind every other control on the page.
  useEffect(() => {
    const jump = (event: KeyboardEvent) => {
      if (event.key === 'F8') box.current?.querySelector('button')?.focus()
    }
    document.addEventListener('keydown', jump)
    return () => document.removeEventListener('keydown', jump)
  }, [])

  const close = () => {
    const inside = box.current?.contains(document.activeElement)
    dismissToast()
    setHeld(false)
    if (inside && before.current instanceof HTMLElement) before.current.focus()
  }

  return (
    <section
      ref={box}
      aria-label="Notifications, F8"
      data-toast
      className="pointer-events-none fixed inset-x-4 bottom-[calc(var(--toast-bottom,1rem)+env(safe-area-inset-bottom))] z-30 grid justify-items-center"
    >
      {/* Always on the page, so screen readers hear what is put into it. */}
      <div role="status" aria-live="polite" className="contents">
        {message && (
          // biome-ignore lint/a11y/noStaticElementInteractions: these only pause the clock and add Escape
          <div
            key={message.id}
            ref={sinkAway}
            // Here too: with a finger, a sheet looks at what was tapped after Undo has taken this off the page.
            data-toast
            onPointerEnter={() => setHeld(true)}
            onPointerLeave={() => setHeld(false)}
            onFocus={(event) => {
              if (!box.current?.contains(event.relatedTarget)) before.current = event.relatedTarget
              setHeld(true)
            }}
            onBlur={(event) => {
              if (!box.current?.contains(event.relatedTarget)) setHeld(false)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') close()
            }}
            className={cx(
              'pointer-events-auto flex min-h-13 max-w-full animate-rise-in items-center gap-2 rounded-md bg-primary py-1 pr-1 pl-4 text-on-primary shadow-float',
              '[--ink:var(--on-primary)]',
            )}
          >
            <span className="min-w-0 break-words py-2 font-semibold">{message.text}</span>
            {message.onUndo && (
              <button
                type="button"
                onClick={() => {
                  // Close first: undoing often shows a message of its own.
                  close()
                  message.onUndo?.()
                }}
                className="pressable min-h-11 shrink-0 rounded-sm px-3 font-extrabold underline decoration-2 underline-offset-4 -outline-offset-3"
              >
                Undo
              </button>
            )}
            <IconButton icon={X} label="Dismiss" onClick={close} />
          </div>
        )}
      </div>
    </section>
  )
}
