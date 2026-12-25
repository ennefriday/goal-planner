import { Button, Switch } from '@goalwren/ui/components'
import { BellOff, CircleAlert, Monitor } from 'lucide-react'
import { chooseHere, type RemindsHere } from './here'
import { Status } from './permission'
import { allowInWindows } from './replan'
import type { PhoneAccess } from './use-access'

/** The switch for this computer only, and what stands in its way. */
export function OnComputer({ here, phone }: { here: RemindsHere; phone: PhoneAccess }) {
  const { access, failed, run, look } = phone
  const { isOn = false, isWaiting, byPhone } = here
  const isBlocked = access?.notifications === 'off'
  const help = byPhone
    ? 'Your phone already does'
    : isWaiting
      ? 'From your first reminder on'
      : isOn && !failed && !isBlocked && 'Also while Goalwren is closed'
  return (
    <div className="border-line border-t">
      <Switch
        icon={Monitor}
        label="Remind me on this computer"
        help={help || undefined}
        checked={isOn}
        onChange={chooseHere}
      />
      {isOn && failed && (
        <Status
          icon={CircleAlert}
          text="Couldn’t check this computer."
          action={
            <Button wide onClick={look}>
              Try again
            </Button>
          }
        />
      )}
      {isOn && !failed && isBlocked && (
        <Status
          icon={BellOff}
          text="Blocked in Windows."
          action={
            <Button wide onClick={() => run(allowInWindows)}>
              Open Windows settings
            </Button>
          }
        >
          Switch on notifications there, and Goalwren in the list below. Then come back here.
        </Status>
      )}
    </div>
  )
}
