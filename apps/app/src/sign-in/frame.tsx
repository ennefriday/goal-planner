import { IconButton } from '@goalwren/ui/components'
import { ArrowLeft, CircleAlert } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'

type FrameProps = { title: string; onBack?: () => void; children: ReactNode }

/** The frame of every screen for signing in. A new step starts at its title, for screen readers too. */
export function Frame({ title, onBack, children }: FrameProps) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  return (
    <main className="screen mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] desk:pt-[max(1rem,16dvh)]">
      <title>{`${title} · Goalwren`}</title>
      <div className="-ml-2.5 min-h-11">
        {onBack && <IconButton icon={ArrowLeft} label="Back" onClick={onBack} />}
      </div>
      <h1
        ref={heading}
        tabIndex={-1}
        className="pt-3 pb-5 font-extrabold text-display leading-[1.1] outline-none"
      >
        {title}
      </h1>
      {children}
    </main>
  )
}

/** A problem that belongs to no single field. */
export function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex gap-3 rounded-md bg-surface p-pad-md font-semibold">
      <CircleAlert aria-hidden className="size-6 shrink-0" strokeWidth={2.2} />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  )
}

/** A quieter way on, under the form. */
export function TextButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="pressable -mx-2 min-h-11 rounded-sm px-2 text-left font-bold underline decoration-2 underline-offset-4"
    >
      {children}
    </button>
  )
}
