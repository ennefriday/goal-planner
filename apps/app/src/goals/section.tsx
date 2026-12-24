import { type ReactNode, useId } from 'react'

type SectionProps = { title: string; action?: ReactNode; children: ReactNode }

/** One part of a goal's page, under its own heading. */
export function Section({ title, action, children }: SectionProps) {
  const id = useId()
  return (
    <section aria-labelledby={id} data-glide={title}>
      <div className="-mr-2.5 flex min-h-11 items-center justify-between gap-2 pb-1">
        <h2 id={id} className="font-bold text-title">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Shows the rest of a list that starts short. */
export const ShowAll = ({ count, onClick }: { count: number; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className="pressable -mx-2 min-h-11 rounded-sm px-2 font-semibold underline underline-offset-4"
  >
    Show all {count}
  </button>
)
