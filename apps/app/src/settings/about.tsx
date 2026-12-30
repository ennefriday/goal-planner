import { platform } from '@goalwren/platform/device'
import { Button, Disclosure } from '@goalwren/ui/components'
import { Keyboard } from 'lucide-react'
import { useState } from 'react'
import { CrashReports } from '../crashes/setting'
import { SeeWelcomeAgain } from '../onboarding/again'
import { showKeys, useComputer } from '../shell/keys/store'
import { NewVersion } from '../updates/new-version'

const PRIVACY = [
  'Saved on this device first, so it works offline.',
  'Synced to your account. Other users can’t reach it.',
  'The journal lock keeps others out on this device. It is not encryption.',
]

/** The code's licences, as the build wrote them, and the font's, which is no code. Windows has a part in Rust. */
const files = () => [
  '/licenses.md',
  ...(platform() === 'windows' ? ['/licenses-windows.md'] : []),
  '/urbanist-licence.txt',
]

const read = async (file: string) => {
  const answer = await fetch(file)
  if (!answer.ok) throw new Error(`${file}: ${answer.status}`)
  return answer.text()
}

/** The licences of the open-source parts. */
function Licences() {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState<string | null>()
  const toggle = () => {
    setOpen(!open)
    if (open || text) return
    setText(undefined)
    Promise.all(files().map(read)).then(
      (texts) => setText(texts.join('\n\n')),
      (error) => {
        console.error('Licences', error)
        setText(null)
      },
    )
  }
  return (
    <Disclosure label="Open-source licences" value="" open={open} onToggle={toggle}>
      {text === null ? (
        <p role="alert" className="text-muted">
          They couldn’t open. Check the connection, then try again.
        </p>
      ) : (
        <section
          // biome-ignore lint/a11y/noNoninteractiveTabindex: a long text that scrolls has to be reachable
          tabIndex={0}
          aria-label="Licences"
          className="max-h-80 overflow-auto rounded-md bg-surface p-pad-md"
        >
          <pre className="whitespace-pre-wrap break-words font-sans text-label">
            {text ?? 'Opening'}
          </pre>
        </section>
      )}
    </Disclosure>
  )
}

export function About() {
  const computer = useComputer()
  return (
    <>
      <p className="font-semibold">Goalwren {__APP_VERSION__}</p>
      <NewVersion />
      <ul aria-label="Privacy" className="rounded-lg bg-surface">
        {PRIVACY.map((line) => (
          <li
            key={line}
            className="border-line border-b px-pad-md py-3 text-pretty last:border-b-0"
          >
            {line}
          </li>
        ))}
      </ul>
      <CrashReports />
      <div>
        <SeeWelcomeAgain />
        {computer && (
          <Button variant="quiet" icon={Keyboard} wide onClick={showKeys}>
            Keyboard shortcuts
          </Button>
        )}
        <Licences />
      </div>
    </>
  )
}
