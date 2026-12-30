import type { Crash, CrashNote, Fault, Place } from '@goalwren/domain'
import { letterFor, type Report } from '@goalwren/platform/crash-reports'
import { Disclosure, Sheet } from '@goalwren/ui/components'
import { type ReactNode, useEffect, useState } from 'react'
import { reportOf } from './book'

const KINDS: Partial<Record<string, string>> = {
  Error: 'An error',
  ANR: 'Goalwren didn’t answer',
  panic: 'The Windows part broke',
}

/** "TypeError: Something is undefined" */
function faultWords({ type, text }: Fault): string {
  if (text) return `${type}: ${text}`
  return type.startsWith('NativeCrash') ? 'Android ended Goalwren' : (KINDS[type] ?? type)
}

const placeWords = ({ file, line, column, name }: Place) => ({
  file: name ? `${name}, ${file}` : file,
  at: column === undefined ? `${line}` : `${line}:${column}`,
})

const SHOWN = 3

function Places({ errors }: Pick<Crash, 'errors'>) {
  const places = errors.flatMap((error) => error.places.map(placeWords))
  const more = places.length - SHOWN
  if (places.length === 0) return 'Not known'
  return (
    <>
      {places.slice(0, SHOWN).map(({ file, at }, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the list never changes, and a place can be in it twice
        <span key={index} className="block break-all">
          {file} <span className="whitespace-nowrap text-muted">{at}</span>
        </span>
      ))}
      {more > 0 && <span className="block text-muted">and {more} more below</span>}
    </>
  )
}

const Line = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="border-line border-b py-3 last:border-b-0">
    <dt className="text-label text-muted">{name}</dt>
    <dd className="min-w-0 break-words font-semibold">{children}</dd>
  </div>
)

const named = ({ name, version }: { name: string; version: string }) => `${name} ${version}`.trim()

function Contents({ report }: { report: Report }) {
  const [open, setOpen] = useState(false)
  const { crash, device } = report
  return (
    <div className="flex flex-col gap-3">
      <dl className="rounded-lg bg-surface px-pad-md">
        <Line name="What broke">
          {crash.errors.map((error, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the list never changes
            <span key={index} className="block">
              {index > 0 && <span className="text-muted">Because of: </span>}
              {faultWords(error)}
            </span>
          ))}
        </Line>
        <Line name="Where in the code">
          <Places errors={crash.errors} />
        </Line>
        <Line name="App">Goalwren {crash.version}</Line>
        <Line name="Device">
          {device.kind}
          <span className="block">
            {named(device.system)}, {named(device.browser)}
          </span>
        </Line>
      </dl>
      <Disclosure label="Word for word" value="" open={open} onToggle={() => setOpen(!open)}>
        <section
          // biome-ignore lint/a11y/noNoninteractiveTabindex: a long text that scrolls has to be reachable
          tabIndex={0}
          aria-label="The whole report"
          className="max-h-80 overflow-auto rounded-md bg-surface p-pad-md"
        >
          <pre className="whitespace-pre-wrap break-all font-sans text-label">
            {letterFor(report)}
          </pre>
        </section>
      </Disclosure>
    </div>
  )
}

type ReportSheetProps = { crashes: CrashNote[]; open: boolean; onClose: () => void }

/** Everything that would be sent, first to read and then exactly as it goes out. */
export function ReportSheet({ crashes, open, onClose }: ReportSheetProps) {
  const [reports, setReports] = useState<Report[]>([])
  useEffect(() => {
    if (!open) return
    Promise.all(crashes.map(reportOf)).then(setReports, (error) => console.error('Crashes', error))
  }, [open, crashes])
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={crashes.length > 1 ? 'What’s in the reports' : 'What’s in the report'}
      description="This and nothing else."
    >
      <div className="flex flex-col gap-6">
        {reports.map((report) => (
          <Contents key={report.id} report={report} />
        ))}
      </div>
    </Sheet>
  )
}
