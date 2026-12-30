import type { DayPlan } from '@goalwren/data'
import { type CrashNote, checkInCard } from '@goalwren/domain'
import { Button, Glide, toast } from '@goalwren/ui/components'
import { useEffect, useState } from 'react'
import { usePartOfDay } from '../check-in/use-part-of-day'
import { usePutAway } from '../check-in/use-put-away'
import { TextButton } from '../sign-in/frame'
import { answer, sendReports, useQuestion, wasAsked } from './book'
import { ReportSheet } from './report-sheet'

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

function Card({ crashes }: { crashes: CrashNote[] }) {
  const [open, setOpen] = useState(false)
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
        <TextButton onClick={() => setOpen(true)}>See what’s in it</TextButton>
      </div>
      <ReportSheet crashes={crashes} open={open} onClose={() => setOpen(false)} />
    </section>
  )
}

/** Is there something to ask on Today now? It waits while the check-in asks its question. */
export function useQuestionOnToday({ day, checkIn }: DayPlan): boolean {
  const asked = checkInCard(usePartOfDay(day), checkIn, usePutAway(day).away)
  return useQuestion().length > 0 && (!asked || asked.done)
}

/** The next time the app opens after a crash: above the day, which stays free to use. */
export function CrashQuestionOnToday({ shown }: { shown: boolean }) {
  const crashes = useQuestion()
  return (
    <Glide by={String(shown)}>
      {shown && (
        <div data-glide="crash" className="pb-6">
          <Card crashes={crashes} />
        </div>
      )}
    </Glide>
  )
}

/** Under the words that a screen broke, for when it keeps Today from opening at all. */
export function CrashQuestion() {
  const crashes = useQuestion()
  if (crashes.length === 0) return null
  return (
    <div className="animate-rise-in pt-4">
      <Card crashes={crashes} />
    </div>
  )
}
