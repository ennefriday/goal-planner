import { cx } from '@goalwren/ui/components'
import { type ReactNode, useContext } from 'react'
import { SessionContext } from '../session/context'
import { SessionNotice } from '../session/notice'
import { SyncMark } from './sync-mark'

type ScreenProps = {
  title: string
  /** One line of controls above the title, such as Back. */
  bar?: ReactNode
  action?: ReactNode
  /** One line under the title. */
  line?: ReactNode
  /** Leaves the window's name to another screen that is open beside this one. */
  beside?: boolean
  /** For one thing to read, not a list: keeps it from spreading over a wide window. */
  narrow?: boolean
  /** Pale blocks for now. They only show when the content takes long enough to notice. */
  waiting?: boolean
  /** A page to write on. The title is only for screen readers and the window. */
  writing?: boolean
  children: ReactNode
}

/** The frame every screen shares: title, how syncing is going, optional action, content. */
export function Screen({
  title,
  bar,
  action,
  line,
  beside,
  narrow,
  waiting,
  writing,
  children,
}: ScreenProps) {
  // Missing on the screen that says something broke. A list beside an open item leaves both to that item.
  const session = useContext(SessionContext)
  const mine = beside ? null : session
  return (
    <div
      data-waiting={waiting || undefined}
      className={cx(
        'screen mx-auto w-full px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-8 desk:px-10 desk:pt-10',
        writing ? 'max-w-[49rem]' : 'max-w-[1120px]',
      )}
    >
      {!beside && <title>{`${title} · Goalwren`}</title>}
      {bar}
      <header
        className={cx(
          'relative',
          writing ? 'sr-only' : line ? 'pb-5' : 'pb-7',
          narrow && 'max-w-xl',
        )}
      >
        <div className="flex min-h-11 desk:min-h-13 flex-wrap items-center justify-between gap-x-4 gap-y-1">
          {/* What is beside the title goes under it rather than break one of its words, as with very large text. */}
          <h1 className="min-w-0 max-w-full flex-1 basis-[min-content] text-balance break-words font-extrabold text-display leading-[1.1]">
            {title}
          </h1>
          {action}
        </div>
        {line}
        {mine && <SyncMark mark={mine.mark} />}
      </header>
      {mine && <SessionNotice />}
      {narrow ? <div className="max-w-xl">{children}</div> : children}
    </div>
  )
}
