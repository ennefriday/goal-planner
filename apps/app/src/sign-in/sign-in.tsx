import { type Account, type AuthProblem, leaveReset } from '@goalwren/platform/auth'
import { useBackToClose } from '@goalwren/ui/components'
import { useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { CodeForm } from './code-form'
import { EmailForm } from './email-form'
import { NewPasswordForm, ResetForm } from './reset-forms'
import { keepStep, keptStep, type Step } from './steps'
import { Welcome } from './welcome'

type SignInProps = {
  /** What went wrong on the way back from Google. */
  problem?: AuthProblem | null
  /** Signing in again while this account's things are on the device. Only this account can. */
  again?: {
    account: Account
    /** To take the lock off the journal. */
    forgotPin?: boolean
    onBack: () => void
    onDone: () => void
  }
}

/** Every screen for signing in. One address, so nothing about it stays in the browser's history. */
export function SignIn({ problem = null, again }: SignInProps) {
  const first: Step = again ? { at: 'email', creating: false } : { at: 'welcome' }
  const [step, setStep] = useState<Step>(() => (again ? first : (keptStep() ?? first)))
  const [email, setEmail] = useState(again?.account.email ?? ('email' in step ? step.email : ''))

  // Fetches its code while there is a connection, for someone who loses it right after signing up.
  const router = useRouter()
  useEffect(() => void router.preloadRoute({ to: '/welcome' }), [router])

  const go = (next: Step) => {
    keepStep(again ? null : next)
    setStep(next)
  }
  const done = () => {
    keepStep(null)
    again?.onDone()
  }
  const back = () => {
    if (step.at === 'new-password') void leaveReset()
    if (step.at === first.at) again?.onBack()
    else if (step.at === 'email') go({ at: 'welcome' })
    else if (step.at === 'code') go({ at: 'email', creating: !step.sure })
    else if (step.at === 'new-password') go({ at: 'reset' })
    else go({ at: 'email', creating: false })
  }
  useBackToClose(!!again || step.at !== 'welcome', back)

  switch (step.at) {
    case 'welcome':
      return <Welcome problem={problem} onEmail={() => go({ at: 'email', creating: false })} />
    case 'email':
      return (
        <EmailForm
          creating={step.creating}
          account={again?.account}
          forgotPin={again?.forgotPin}
          email={email}
          onEmail={setEmail}
          onCreating={(creating) => go({ at: 'email', creating })}
          onReset={() => go({ at: 'reset' })}
          onCode={(address, sure) => go({ at: 'code', email: address, sentAt: Date.now(), sure })}
          onDone={done}
          onBack={back}
        />
      )
    case 'code':
      return (
        <CodeForm
          email={step.email}
          sentAt={step.sentAt}
          sure={step.sure}
          onSent={() => go({ ...step, sentAt: Date.now() })}
          onDone={done}
          onSignIn={() => go({ at: 'email', creating: false })}
          onReset={() => go({ at: 'reset' })}
          onOtherEmail={() => {
            setEmail('')
            go({ at: 'email', creating: true })
          }}
          onBack={back}
        />
      )
    case 'reset':
      return (
        <ResetForm
          account={again?.account}
          email={email}
          onEmail={setEmail}
          onSent={(address) => go({ at: 'new-password', email: address, sentAt: Date.now() })}
          onBack={back}
        />
      )
    case 'new-password':
      return (
        <NewPasswordForm
          email={step.email}
          sentAt={step.sentAt}
          onSent={() => go({ ...step, sentAt: Date.now() })}
          onDone={done}
          onBack={back}
        />
      )
  }
}
