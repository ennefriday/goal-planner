import { Link } from '@tanstack/react-router'
import { CircleAlert } from 'lucide-react'

/** One notice for all changes that wait because the account is full. They need no decision, only room. */
export const FullNotice = () => (
  <div className="flex gap-3 rounded-lg bg-surface px-pad-md pt-4 pb-2">
    <CircleAlert aria-hidden className="size-6 shrink-0" strokeWidth={2.2} />
    <div className="min-w-0">
      <p role="status" className="text-pretty">
        <strong className="font-bold">Your account is full.</strong> New things wait on this device
        until there is room.
      </p>
      <Link
        to="/settings/data"
        className="pressable -mx-2 inline-flex min-h-11 items-center rounded-sm px-2 font-bold underline decoration-2 underline-offset-4"
      >
        Make room
      </Link>
    </div>
  </div>
)
