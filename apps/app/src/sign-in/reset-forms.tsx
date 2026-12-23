import {
  type Account,
  finishReset,
  MIN_PASSWORD,
  passwordProblem,
  sendCode,
} from '@goalwren/platform/auth'
import { Button, PasswordField, TextField } from '@goalwren/ui/components'
import { CodeField } from './code-field'
import { looksLikeEmail } from './email-form'
import { Frame, Problem } from './frame'
import { SendAgain } from './send-again'
import { useAttempt } from './use-attempt'
import { wordsFor } from './words'

type ResetFormProps = {
  account?: Account
  email: string
  onEmail: (email: string) => void
  onSent: (email: string) => void
  onBack: () => void
}

/** First half: where to send the code. */
export function ResetForm({ account, email, onEmail, onSent, onBack }: ResetFormProps) {
  const { form, busy, problem, attempt } = useAttempt()
  const words = wordsFor(problem)
  const submit = async () => {
    const address = email.trim()
    const sent = await attempt(async () =>
      looksLikeEmail(address) ? sendCode('reset', address) : 'bad_email',
    )
    if (sent) onSent(address)
  }
  return (
    <Frame title="Reset password" onBack={onBack}>
      <form
        ref={form}
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <p className="text-muted">We’ll email you a code. Then you choose a new password.</p>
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
        {words.form && <Problem>{words.form}</Problem>}
        <Button type="submit" wide loading={busy}>
          Send code
        </Button>
      </form>
    </Frame>
  )
}

type NewPasswordFormProps = {
  email: string
  sentAt: number
  onSent: () => void
  onDone: () => void
  onBack: () => void
}

/** Second half: the code and the new password, saved together. */
export function NewPasswordForm({ email, sentAt, onSent, onDone, onBack }: NewPasswordFormProps) {
  const { form, busy, problem, attempt } = useAttempt()
  const words = wordsFor(problem)
  const submit = async (data: FormData) => {
    const code = String(data.get('code'))
    const password = String(data.get('password'))
    const saved = await attempt(async () => {
      if (!code) return 'wrong_code'
      return passwordProblem(password) ?? finishReset(email, code, password)
    })
    if (saved) onDone()
  }
  return (
    <Frame title="Choose a new password" onBack={onBack}>
      <div className="flex flex-col gap-5">
        <p className="break-words text-muted">
          If <strong className="font-bold text-ink">{email}</strong> has an account, we sent it a
          code. If nothing comes, look in spam.
        </p>
        <form
          ref={form}
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault()
            void submit(new FormData(event.currentTarget))
          }}
        >
          {/* Tells password managers whose new password this is. */}
          <input hidden readOnly name="email" autoComplete="username" value={email} />
          <CodeField error={words.code} />
          <PasswordField
            label="New password"
            name="password"
            autoComplete="new-password"
            help={`At least ${MIN_PASSWORD} characters.`}
            error={words.password}
          />
          {words.form && <Problem>{words.form}</Problem>}
          <Button type="submit" wide loading={busy}>
            Save and sign in
          </Button>
        </form>
        <SendAgain reason="reset" email={email} sentAt={sentAt} onSent={onSent} />
      </div>
    </Frame>
  )
}
