import {
  type Account,
  createAccount,
  googleAvailable,
  googleElsewhere,
  MIN_PASSWORD,
  passwordProblem,
  signIn,
} from '@goalwren/platform/auth'
import { Button, PasswordField, TextField } from '@goalwren/ui/components'
import { Frame, Problem, TextButton } from './frame'
import { GoogleButton } from './google-button'
import { useAttempt } from './use-attempt'
import { wordsFor } from './words'

type EmailFormProps = {
  creating: boolean
  /** Set when this account signs in again. Then the address can't be changed. */
  account?: Account
  /** Signing in takes the lock off the journal. */
  forgotPin?: boolean
  email: string
  onEmail: (email: string) => void
  onCreating: (creating: boolean) => void
  onReset: () => void
  /** A code is on its way. `sure` when the address certainly needs one. */
  onCode: (email: string, sure: boolean) => void
  onDone: () => void
  onBack: () => void
}

export const looksLikeEmail = (text: string) => /^\S+@\S+\.\S+$/.test(text)

export function EmailForm({
  creating,
  account,
  forgotPin = false,
  email,
  onEmail,
  onCreating,
  onReset,
  onCode,
  onDone,
  onBack,
}: EmailFormProps) {
  const { form, busy, problem, attempt } = useAttempt()
  const words = wordsFor(problem)

  const submit = async (data: FormData) => {
    const address = String(data.get('email')).trim()
    const password = String(data.get('password'))
    await attempt(async () => {
      if (!looksLikeEmail(address)) return 'bad_email'
      if (creating) {
        const wrong = passwordProblem(password) ?? (await createAccount(address, password))
        if (!wrong) onCode(address, false)
        return wrong
      }
      const wrong = password ? await signIn(address, password) : 'wrong_password'
      if (wrong === 'not_confirmed') onCode(address, true)
      if (!wrong) onDone()
      return wrong
    })
  }

  // Closing Google's own window looks the same as success to an account that is still signed in, and that must not
  // open the journal. A password always proves who it is.
  const withGoogle = googleAvailable() && !forgotPin
  const title = account ? 'Sign in again' : creating ? 'Create account' : 'Sign in'
  return (
    <Frame key={title} title={title} onBack={onBack}>
      <div className="flex flex-col gap-5">
        {account && (
          <p className="text-muted">
            {forgotPin
              ? 'Signing in takes the lock off your journal. Every entry stays, and you can set a new PIN after.'
              : 'Your things are still on this device. Signing in lets them sync again.'}
          </p>
        )}
        {account && withGoogle && <GoogleButton onDone={onDone} />}
        <form
          ref={form}
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault()
            void submit(new FormData(event.currentTarget))
          }}
        >
          <TextField
            label="Email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            readOnly={!!account}
            value={email}
            onChange={(event) => onEmail(event.target.value)}
            error={words.email}
          />
          <PasswordField
            // Password managers must see a new field, not an old one that changed its meaning.
            key={creating ? 'new' : 'current'}
            label="Password"
            name="password"
            autoComplete={creating ? 'new-password' : 'current-password'}
            help={
              creating
                ? `At least ${MIN_PASSWORD} characters.`
                : !withGoogle &&
                  (googleAvailable() || googleElsewhere()) &&
                  'Signed up with Google? Choose “Reset password” to set a password.'
            }
            error={words.password}
          />
          {words.form && <Problem>{words.form}</Problem>}
          <Button type="submit" wide loading={busy}>
            {creating ? 'Create account' : 'Sign in'}
          </Button>
        </form>
        <div className="flex flex-col items-start gap-1">
          {!creating && <TextButton onClick={onReset}>Reset password</TextButton>}
          {!account && (
            <TextButton onClick={() => onCreating(!creating)}>
              {creating ? 'I already have an account' : 'New here? Create an account'}
            </TextButton>
          )}
        </div>
      </div>
    </Frame>
  )
}
