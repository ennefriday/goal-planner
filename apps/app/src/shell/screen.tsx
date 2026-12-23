import { type ReactNode, useContext } from 'react'
import { SessionContext } from '../session/context'
import { SessionNotice } from '../session/notice'
import { SyncMark } from './sync-mark'

type ScreenProps = { title: string; action?: ReactNode; children: ReactNode }

/** The frame every screen shares: title, how syncing is going, optional action, content. */
export function Screen({ title, action, children }: ScreenProps) {
  // Missing on the screen that says something broke.
  const session = useContext(SessionContext)
  return (
    <div className="screen mx-auto w-full max-w-[1120px] px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-8 desk:px-10 desk:pt-10">
      <title>{`${title} · Goalwren`}</title>
      <header className="relative flex min-h-11 items-center justify-between gap-4 pb-6">
        <h1 className="min-w-0 break-words font-extrabold text-display leading-[1.1]">{title}</h1>
        {action}
        {session && <SyncMark sync={session.sync} />}
      </header>
      {session && <SessionNotice />}
      {children}
    </div>
  )
}
