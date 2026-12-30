import { DOWNLOAD_PAGE, restartIntoUpdate, updatesItself } from '@goalwren/platform/updates'
import { Button, buttonClass, cx } from '@goalwren/ui/components'
import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useNewVersion } from './updates'

/** One line, only while a new version is ready. */
export function NewVersion() {
  const version = useNewVersion()
  const [state, setState] = useState<'restarting' | 'failed'>()
  if (!version) return null

  const restart = async () => {
    setState('restarting')
    try {
      await restartIntoUpdate()
    } catch (error) {
      console.error('Updates', error)
    }
    // Whoever is still here wasn't restarted.
    setState('failed')
  }
  return (
    <div
      role="status"
      className="flex animate-unfold flex-wrap items-center gap-3 rounded-lg bg-surface px-pad-md py-3"
    >
      <Sparkles aria-hidden className="size-5 shrink-0" strokeWidth={2.2} />
      {/* It takes all the room that is left. Alone on its line, the button does. */}
      <p className="min-w-0 grow-999 basis-28">
        <span className="block font-semibold">A new version is ready</span>
        <span className="block text-label text-muted">
          {state === 'failed' ? 'That didn’t work. Close Goalwren and open it again.' : version}
        </span>
      </p>
      <div className="grow">
        {updatesItself() ? (
          <Button wide loading={state === 'restarting'} onClick={restart}>
            Restart now
          </Button>
        ) : (
          <a href={DOWNLOAD_PAGE} className={cx(buttonClass(), 'w-full')}>
            Get it
          </a>
        )}
      </div>
    </div>
  )
}
