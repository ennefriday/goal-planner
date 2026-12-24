import { Sheet } from '@goalwren/ui/components'
import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { onComputer } from './here'

type Help = { why: string; steps: { where: string; step: string }[]; lost: string }

/** From each maker's own support pages. The sources are in docs/NOTIFICATIONS.md. */
const PHONE: Help = {
  why: 'Some phones stop apps to save battery. Allow Goalwren in the phone’s Settings. Names may differ on yours.',
  steps: [
    {
      where: 'Any phone',
      step: 'In Apps, Goalwren, open the battery page and choose Unrestricted.',
    },
    {
      where: 'Samsung',
      step: 'In Battery, Background usage limits, add Goalwren to Never sleeping apps.',
    },
    {
      where: 'Xiaomi, Redmi, POCO',
      step: 'In Apps, Goalwren, switch on Autostart and set Battery saver to No restrictions.',
    },
    {
      where: 'Oppo, Realme',
      step: 'In Apps, Goalwren, Battery usage, allow background activity. If there is Auto launch, switch it on.',
    },
    {
      where: 'Tecno, Infinix, itel',
      step: 'In the Phone Master app, open Toolbox, Auto‑start Management, and allow Goalwren.',
    },
  ],
  lost: 'A reminder is lost if the phone is off when it is due. After a force stop, open Goalwren once to get them back.',
}

const COMPUTER: Help = {
  why: 'Look in Windows’ Settings, under System, Notifications.',
  steps: [
    {
      where: 'Do not disturb',
      step: 'Switch it off, or add Goalwren to the priority notifications. While it is on, reminders only wait in the notification centre.',
    },
    { where: 'Goalwren', step: 'It has to be on in the list of apps, with banners.' },
  ],
  lost: 'A computer that was off or asleep shows a reminder up to five minutes late. After that, look at Today.',
}

export function ReminderHelp() {
  const [open, setOpen] = useState(false)
  const { why, steps, lost } = onComputer() ? COMPUTER : PHONE
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pressable flex min-h-14 w-full items-center justify-between gap-4 border-line border-t py-pad-sm text-left font-semibold"
      >
        Reminders not arriving?
        <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" strokeWidth={2} />
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Reminders not arriving?"
        description={why}
      >
        <dl className="flex flex-col gap-4">
          {steps.map(({ where, step }) => (
            <div key={where}>
              <dt className="font-bold">{where}</dt>
              <dd>{step}</dd>
            </div>
          ))}
        </dl>
        <p className="pt-6 text-muted">{lost}</p>
      </Sheet>
    </>
  )
}
