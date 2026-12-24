import type { Area } from '@goalwren/ui/areas'
import { addedEntries, cx, IconButton } from '@goalwren/ui/components'
import { useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

type Home = '/routines' | '/progress'

/** Leaves for the screen it was opened from, or for `home` when there is none. */
export function useLeave(home: Home = '/routines') {
  const router = useRouter()
  const canGoBack = useCanGoBack()
  const navigate = useNavigate()
  return () => {
    // Each step that was passed has an entry of its own in the history.
    if (canGoBack) router.history.go(-1 - addedEntries())
    else void navigate({ to: home, replace: true })
  }
}

type RunFrameProps = {
  title: string
  /** Beside the title, such as "2 of 5". */
  aside?: ReactNode
  /** The life area that gives the screen its colour. */
  area?: Area
  className?: string
  /** Where Close leads when nothing was open before. */
  home?: Home
  children: ReactNode
}

/** A whole screen for one thing. The menu is gone, so Close is always there. */
export function RunFrame({ title, aside, area, className, home, children }: RunFrameProps) {
  const leave = useLeave(home)
  return (
    <div
      data-area={area}
      className={cx('fixed inset-0 isolate overflow-y-auto overscroll-contain text-ink', className)}
    >
      <title>{`${title} · Goalwren`}</title>
      <div className="mx-auto flex min-h-full w-full max-w-xl flex-col px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] desk:py-10">
        <header className="flex items-center gap-2">
          <div className="-ml-2.5">
            <IconButton icon={X} label="Close" onClick={leave} />
          </div>
          <h1 className="line-clamp-2 min-w-0 flex-1 break-words font-bold">{title}</h1>
          {aside}
        </header>
        {children}
      </div>
    </div>
  )
}
