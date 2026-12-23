import { Button, Sheet } from '@goalwren/ui/components'
import { useState } from 'react'

/** From each maker's own support pages. The sources are in docs/NOTIFICATIONS.md. */
const STEPS = [
  {
    phone: 'Any phone',
    step: 'In Apps, Goalwren, open the battery page and choose Unrestricted.',
  },
  {
    phone: 'Samsung',
    step: 'In Battery, Background usage limits, add Goalwren to Never sleeping apps.',
  },
  {
    phone: 'Xiaomi, Redmi, POCO',
    step: 'In Apps, Goalwren, switch on Autostart and set Battery saver to No restrictions.',
  },
  {
    phone: 'Oppo, Realme',
    step: 'In Apps, Goalwren, Battery usage, allow background activity. If there is Auto launch, switch it on.',
  },
  {
    phone: 'Tecno, Infinix, itel',
    step: 'In the Phone Master app, open Toolbox, Auto-start Management, and allow Goalwren.',
  },
]

export function ReminderHelp() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="quiet" wide onClick={() => setOpen(true)}>
        Reminders not arriving?
      </Button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Reminders not arriving?"
        description="Some phones stop apps to save battery. Allow Goalwren in the phone’s Settings. Names may differ on yours."
      >
        <dl className="flex flex-col gap-4">
          {STEPS.map(({ phone, step }) => (
            <div key={phone}>
              <dt className="font-bold">{phone}</dt>
              <dd>{step}</dd>
            </div>
          ))}
        </dl>
        <p className="pt-6 text-muted">
          A reminder is lost if the phone is off when it is due. After a force stop, open Goalwren
          once to get them back.
        </p>
      </Sheet>
    </>
  )
}
