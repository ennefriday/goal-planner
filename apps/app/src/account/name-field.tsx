import { useData, useLive } from '@goalwren/data/react'
import { TextField } from '@goalwren/ui/components'
import { useState } from 'react'
import { showProblem } from '../problem'

/** What the user is called. It is saved on leaving the field, or with Enter. */
export function NameField() {
  const data = useData()
  const { value: saved } = useLive((data) => data.profile.get(), [])
  /** What is typed, while it isn't saved yet. */
  const [typed, setTyped] = useState<string>()
  if (!saved) return null

  const save = async () => {
    if (typed === undefined) return
    try {
      await data.profile.update({ displayName: typed.trim() })
      // Typing may have gone on meanwhile.
      setTyped((now) => (now === typed ? undefined : now))
    } catch (error) {
      showProblem(error)
    }
  }
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <TextField
        label="Name"
        value={typed ?? saved.displayName ?? ''}
        maxLength={80}
        autoComplete="name"
        enterKeyHint="done"
        onChange={(event) => setTyped(event.target.value)}
        onBlur={() => void save()}
      />
    </form>
  )
}
