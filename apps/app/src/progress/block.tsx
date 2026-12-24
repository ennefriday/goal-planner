import { type ReactNode, useId } from 'react'

type BlockProps = {
  title: string
  /** One line under the title. */
  line?: ReactNode
  children: ReactNode
}

/** One part of Progress under its own heading. */
export function Block({ title, line, children }: BlockProps) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-4">
      <div>
        <h2 id={id} className="font-bold text-title">
          {title}
        </h2>
        {line && <p className="text-muted">{line}</p>}
      </div>
      {children}
    </section>
  )
}
