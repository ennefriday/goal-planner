import { useEffect, useEffectEvent, useRef, useState } from 'react'

/** How long after the last key the text is saved. */
const PAUSE = 600

/**
 * Text that saves itself: a moment after the last key, and at once when the field is left, the sheet closes or
 * the app goes to the background. So nothing typed is ever lost. `stored` is what storage has now.
 */
export function useTyping(stored: string, save: (text: string) => void) {
  const [text, setText] = useState(stored)
  // What was typed and not saved yet.
  const typed = useRef<string>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    if (typed.current === null) setText(stored)
  }, [stored])

  const saveNow = () => {
    clearTimeout(timer.current)
    if (typed.current === null) return
    const next = typed.current
    typed.current = null
    if (next !== stored) save(next)
  }
  const leave = useEffectEvent(saveNow)
  useEffect(() => {
    const hide = () => document.hidden && leave()
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      leave()
    }
  }, [])

  return {
    text,
    onChange: (next: string) => {
      setText(next)
      typed.current = next
      clearTimeout(timer.current)
      timer.current = setTimeout(saveNow, PAUSE)
    },
    saveNow,
    /** Goes back to what storage has. */
    reset: () => {
      clearTimeout(timer.current)
      typed.current = null
      setText(stored)
    },
  }
}
