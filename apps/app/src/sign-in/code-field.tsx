import { TextField } from '@goalwren/ui/components'

/** Takes any number of digits: the server decides how long a code is. */
export function CodeField({ error }: { error?: string }) {
  return (
    <TextField
      label="Code"
      name="code"
      inputMode="numeric"
      autoComplete="one-time-code"
      autoCapitalize="none"
      spellCheck={false}
      // Copied codes often come with spaces.
      onInput={(event) => {
        const field = event.currentTarget
        const digits = field.value.replace(/\D/g, '')
        if (digits !== field.value) field.value = digits
      }}
      error={error}
    />
  )
}
