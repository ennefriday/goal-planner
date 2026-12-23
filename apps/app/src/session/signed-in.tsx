import { type Data, openData } from '@goalwren/data'
import { DataProvider } from '@goalwren/data/react'
import { ErrorState, Loading } from '@goalwren/ui/components'
import { type ReactNode, useEffect, useState } from 'react'

/** Until login is connected, everything is kept on this device under this one account. */
const LOCAL_ACCOUNT = '00000000-0000-4000-8000-000000000001'

/** Opens the user's data, and gives it to every screen inside. */
export function SignedIn({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let left = false
    let opened: Data | undefined
    openData(LOCAL_ACCOUNT).then(
      (result) => {
        opened = result
        if (left) result.close()
        else setData(result)
      },
      (error) => {
        console.error(error)
        if (!left) setFailed(true)
      },
    )
    return () => {
      left = true
      opened?.close()
    }
  }, [])

  if (failed) {
    return (
      <ErrorState
        title="Your data couldn’t open"
        onRetry={() => location.reload()}
        retryLabel="Reload"
      >
        Nothing is lost. Reloading usually fixes it.
      </ErrorState>
    )
  }
  if (!data) return <Loading label="Opening">{null}</Loading>
  return <DataProvider value={data}>{children}</DataProvider>
}
