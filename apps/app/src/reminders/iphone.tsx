import { browser } from '@goalwren/platform/browser'
import type { WebPush } from '@goalwren/platform/push'
import { Button, Sheet } from '@goalwren/ui/components'
import { CircleAlert, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { OpenSafari, SafariSteps } from '../web/steps'
import { Status } from './permission'

/** What is still missing on an iPhone before it can remind. */
export function IPhoneNeeds({ what }: { what: WebPush }) {
  const [open, setOpen] = useState(false)
  if (what === 'old') {
    return (
      <Status icon={CircleAlert} text="This iPhone needs an update.">
        Reminders work from iOS 16.4 on. In the iPhone’s Settings, open General, Software Update.
      </Status>
    )
  }
  if (what !== 'browser') return null
  const { safari } = browser()
  return (
    <>
      <Status
        icon={Smartphone}
        text="They need Goalwren on your home screen."
        action={
          <Button wide onClick={() => setOpen(true)}>
            Show me how
          </Button>
        }
      >
        An iPhone only reminds you from there.
      </Status>
      <Sheet open={open} onClose={() => setOpen(false)} title="Put Goalwren on your home screen">
        {safari ? <SafariSteps version={safari} /> : <OpenSafari />}
      </Sheet>
    </>
  )
}
