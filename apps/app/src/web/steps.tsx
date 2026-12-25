import { Button } from '@goalwren/ui/components'
import { Check, Copy, Ellipsis, type LucideIcon, Share, SquarePlus } from 'lucide-react'
import { type ReactNode, useState } from 'react'

/** From this version on Safari keeps Share behind three dots, unless someone chose another place for its tabs. */
const DOTS_SINCE = 26

/** The taps in Safari, each drawn as it looks there. */
export function SafariSteps({ version }: { version: number }) {
  return (
    <Steps>
      {version >= DOTS_SINCE ? (
        <Step help="If you see Share right away, tap that.">
          Tap <Drawn round icon={Ellipsis} name="the three dots" /> then{' '}
          <Drawn icon={Share}>Share</Drawn>
        </Step>
      ) : (
        <Step help="In Safari’s toolbar.">
          Tap <Drawn round icon={Share} name="Share, the square with an arrow" />
        </Step>
      )}
      <Step help={version >= DOTS_SINCE ? 'Not there? Tap View More.' : 'Not there? Scroll down.'}>
        Choose <Drawn icon={SquarePlus}>Add to Home Screen</Drawn>
      </Step>
      <Step help="Then open Goalwren from there and sign in.">
        Tap <Drawn>Add</Drawn>
      </Step>
    </Steps>
  )
}

/** Every other browser on an iPhone: the page has to get to Safari first. */
export function OpenSafari() {
  const [copied, setCopied] = useState<boolean>()
  const address = location.origin
  const copy = () =>
    navigator.clipboard.writeText(address).then(
      () => setCopied(true),
      () => setCopied(false),
    )
  return (
    <div className="flex flex-col gap-4">
      <p className="select-all break-all rounded-md bg-surface px-pad-md py-3.5 text-center font-bold">
        {address.replace('https://', '')}
      </p>
      <Button wide icon={copied ? Check : Copy} onClick={copy}>
        {copied ? 'Copied' : 'Copy the address'}
      </Button>
      <p role="status" className="text-center text-label text-muted">
        {copied === false
          ? 'Copying didn’t work. Type the address in Safari.'
          : 'Then open Safari and paste it at the top.'}
      </p>
    </div>
  )
}

const Steps = ({ children }: { children: ReactNode }) => (
  <ol className="*:border-line *:border-t *:py-3.5 *:first:border-t-0 *:first:pt-0">{children}</ol>
)

const Step = ({ children, help }: { children: ReactNode; help: string }) => (
  <li>
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5 font-bold text-title">{children}</p>
    <p className="pt-1.5 text-label text-muted">{help}</p>
  </li>
)

type DrawnProps = { icon?: LucideIcon; round?: boolean; name?: string; children?: string }

/** A button of Safari's, drawn. It can't be tapped here, so it has an outline and no fill. */
const Drawn = ({ icon: Icon, round, name, children }: DrawnProps) => (
  <span
    className={`inline-flex min-h-9 items-center gap-2 border-2 border-line text-body ${round ? 'w-9 justify-center rounded-full' : 'rounded-full px-3'}`}
  >
    {Icon && <Icon aria-hidden className="size-5 shrink-0" strokeWidth={2.2} />}
    {name && <span className="sr-only">{name}</span>}
    {children}
  </span>
)
