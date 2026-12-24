import { useData, useLive } from '@goalwren/data/react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { type ReactNode, useEffect, useState } from 'react'
import { useKept } from '../kept'
import { GettingReady } from '../session/getting-ready'

/**
 * Takes a new user to the welcome, once each time the app opens. Nothing else is drawn until that is decided, so
 * neither Today nor the welcome ever flashes by.
 */
export function WelcomeFirst({ children }: { children: ReactNode }) {
  const { welcome } = useData()
  const navigate = useNavigate()
  const { value, error } = useLive((data) => data.welcome.due(), [])
  const due = useKept(value)
  // Not `location`: that changes while the screen from before is still up.
  const isThere = useRouterState({
    select: ({ resolvedLocation }) => resolvedLocation?.pathname === '/welcome',
  })
  const [wasThere, setWasThere] = useState(isThere)
  if (isThere && !wasThere) setWasThere(true)
  const take = due === 'yes' && !wasThere

  useEffect(() => {
    if (take) void navigate({ to: '/welcome', replace: true })
  }, [take, navigate])
  useEffect(() => {
    if (due === 'used') welcome.settle().catch((problem) => console.error('Welcome', problem))
  }, [due, welcome])

  if (wasThere || error) return children
  if (due === 'unsure') return <GettingReady />
  return due && !take ? children : null
}
