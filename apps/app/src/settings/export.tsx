import { useData } from '@goalwren/data/react'
import { removeSharedFiles, saveFiles } from '@goalwren/platform/save-file'
import { Button } from '@goalwren/ui/components'
import { Check, Download, FileJson, FileText } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { PinSheet } from '../lock/pin-sheet'
import { useJournalLock } from '../lock/use-journal-lock'
import { useSession } from '../session/context'
import { Problem } from '../sign-in/frame'

type Part = 'both' | 'data' | 'journal'
type Done = { how: 'shared' | 'downloaded'; names: { data: string; journal: string } }

/** Everything the user has, as files of their own. Made on this device, so it works offline. */
export function ExportSection() {
  const data = useData()
  const { account } = useSession()
  const { phase } = useJournalLock()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [done, setDone] = useState<Done>()
  const [pin, setPin] = useState<{ part: Part; open: boolean; key: number }>()
  const heading = useRef<HTMLHeadingElement>(null)

  // What was shared stays in the cache until the user has moved on.
  useEffect(() => () => void removeSharedFiles(), [])

  const make = async (part: Part) => {
    setBusy(true)
    setFailed(false)
    try {
      const day = await data.today()
      const names = { data: `goalwren-${day}.json`, journal: `goalwren-journal-${day}.md` }
      const files = await data.export.all({ email: account.email })
      const all = [
        { part: 'data', name: names.data, type: 'application/json', text: files.data },
        { part: 'journal', name: names.journal, type: 'text/markdown', text: files.journal },
      ]
      const how = await saveFiles(all.filter((file) => part === 'both' || file.part === part))
      if (how !== 'cancelled') setDone({ how, names })
    } catch (error) {
      console.error('Export', error)
      setFailed(true)
    }
    setBusy(false)
  }

  /** With a lock on the journal, the PIN or finger comes first, every time. */
  const start = (part: Part) => {
    if (busy || phase === 'checking') return
    if (phase === 'off') void make(part)
    else setPin((last) => ({ part, open: true, key: (last?.key ?? 0) + 1 }))
  }

  return (
    <section aria-labelledby="export-title" className="flex flex-col gap-3">
      <h3 id="export-title" ref={heading} className="font-bold text-title">
        Export
      </h3>
      <p className="text-pretty text-muted">Everything in one file, and your journal as text.</p>
      <Button wide icon={Download} loading={busy} onClick={() => start('both')}>
        Export
      </Button>
      {failed && <Problem>The export didn’t work. Your data is safe. Try again.</Problem>}
      <div role="status" className="empty:hidden">
        {done && (
          <div className="flex animate-rise-in flex-col gap-1 rounded-lg bg-surface p-pad-md">
            <p className="flex items-center gap-2 font-bold">
              <Check aria-hidden className="size-5 shrink-0" strokeWidth={3} />
              {done.how === 'shared' ? 'Exported' : 'Downloaded'}
            </p>
            {(['data', 'journal'] as const).map((part) => {
              const Icon = part === 'data' ? FileJson : FileText
              return (
                <button
                  key={part}
                  type="button"
                  aria-label={`Save ${done.names[part]} again`}
                  onClick={() => start(part)}
                  className="pressable group -mx-2 flex min-h-11 items-center gap-3 rounded-sm px-2 text-left font-semibold"
                >
                  <Icon aria-hidden className="size-5 shrink-0" strokeWidth={2} />
                  <span className="min-w-0 flex-1 break-all">{done.names[part]}</span>
                  <Download
                    aria-hidden
                    className="size-4 shrink-0 transition-transform duration-(--time-tick) ease-out group-active:translate-y-1"
                    strokeWidth={2.4}
                  />
                </button>
              )
            })}
          </div>
        )}
      </div>
      {pin && (
        <PinSheet
          key={pin.key}
          task="export"
          open={pin.open}
          onClose={() => setPin((last) => last && { ...last, open: false })}
          onProven={() => void make(pin.part)}
        />
      )}
    </section>
  )
}
