import type { ReactNode } from 'react'

type ScreenProps = { title: string; action?: ReactNode; children: ReactNode }

/** The frame every screen shares: title, optional action, content. */
export function Screen({ title, action, children }: ScreenProps) {
  return (
    <div className="screen mx-auto w-full max-w-[1120px] px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-8 desk:px-10 desk:pt-10">
      <title>{`${title} · Goalwren`}</title>
      <header className="flex min-h-11 items-center justify-between gap-4 pb-4">
        <h1 className="font-extrabold text-display leading-[1.1]">{title}</h1>
        {action}
      </header>
      {children}
    </div>
  )
}

/** One line that says what will appear here. */
export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-surface p-6 text-body text-muted">{children}</p>
}
