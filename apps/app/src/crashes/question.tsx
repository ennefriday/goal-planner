import type { CrashNote } from '@goalwren/domain'
import { Button, toast } from '@goalwren/ui/components'
import { type ComponentType, lazy, Suspense, useEffect, useState } from 'react'
import { TextButton } from '../sign-in/frame'
import { answer, sendReports, useQuestion, wasAsked } from './book'
import type { ReportSheetProps } from './report-sheet'

/** Only few people ever open it. If it can't be had, the question must not break the screen. */
const ReportSheet = lazy<ComponentType<ReportSheetProps>>(() =>
  import('./report-sheet').then(
    ({ ReportSheet }) => ({ default: ReportSheet }),
    () => ({ default: () => null }),
  ),
)

async function say(what: 'send' | 'always') {
  answer(what)
  const isGone = await sendReports()
  if (what === 'always') toast('Sent from now on. You can change it in Settings, About.')
  else if (isGone) toast('Sent. Thank you.')
  else toast(navigator.onLine ? 'It goes out a little later.' : 'It goes out once you’re online.')
}

/** Narrower than a button, so that the three stay beside each other on a small phone. */
const OtherAnswer = (props: { onClick: () => void; children: string }) => (
  <button
    type="button"
    className="pressable min-h-13 rounded-md px-pad-md font-bold max-[22rem]:px-2 max-[22rem]:text-label"
    {...props}
  />
)

export function CrashCard({ crashes }: { crashes: CrashNote[] }) {
  const [sheet, setSheet] = useState<'open' | 'closed'>()
  const many = crashes.length > 1
  const ids = crashes.map(({ id }) => id).join()
  useEffect(() => void wasAsked(ids.split(',')), [ids])
  return (
    <section
      aria-label="Crash report"
      className="flex max-w-xl flex-col gap-3 rounded-lg bg-surface p-pad-md"
    >
      <div>
        <h2 className="font-bold text-title">
          {many ? `Send ${crashes.length} crash reports?` : 'Send a crash report?'}
        </h2>
        <p className="mt-1 text-pretty text-label text-muted">
          Goalwren broke last time. Nothing you wrote is in {many ? 'them' : 'it'}.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <Button onClick={() => say('send')}>Send</Button>
        <OtherAnswer onClick={() => say('always')}>Always</OtherAnswer>
        <OtherAnswer onClick={() => answer('no')}>Don’t send</OtherAnswer>
      </div>
      <div className="-my-2">
        <TextButton onClick={() => setSheet('open')}>See what’s in it</TextButton>
      </div>
      <Suspense>
        {sheet && (
          <ReportSheet
            crashes={crashes}
            open={sheet === 'open'}
            onClose={() => setSheet('closed')}
          />
        )}
      </Suspense>
    </section>
  )
}

/** Under the words that a screen broke, for when it keeps Today from opening at all. */
export function CrashQuestion() {
  const crashes = useQuestion()
  if (crashes.length === 0) return null
  return (
    <div className="animate-rise-in pt-4">
      <CrashCard crashes={crashes} />
    </div>
  )
}
