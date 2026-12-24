import { Button, Sheet, TextField } from '@goalwren/ui/components'
import { type FormEvent, useId, useRef, useState } from 'react'
import { problemOf } from '../problem'

type NameSheetProps = {
  open: boolean
  onClose: () => void
  /** What it is, such as "plan". */
  item: string
  /** The name so far. Without one the sheet adds something new. */
  name?: string
  onSave: (name: string) => Promise<unknown>
}

/** Names something new, or gives it another name. */
export function NameSheet({ open, onClose, item, name, onSave }: NameSheetProps) {
  const [typed, setTyped] = useState<string>()
  const [error, setError] = useState<string>()
  const field = useRef<HTMLInputElement>(null)
  const id = useId()
  const save = async (event: FormEvent) => {
    event.preventDefault()
    try {
      await onSave(typed ?? name ?? '')
      onClose()
    } catch (problem) {
      setError(problemOf(problem))
      field.current?.focus()
    }
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={name === undefined ? `Add a ${item}` : `Edit ${item}`}
      initialFocus={field}
      footer={
        <Button type="submit" form={id}>
          {name === undefined ? `Add ${item}` : 'Save changes'}
        </Button>
      }
    >
      <form id={id} noValidate onSubmit={save} className="pb-2">
        <TextField
          ref={field}
          label="Name"
          value={typed ?? name ?? ''}
          onChange={(event) => {
            setTyped(event.target.value)
            setError(undefined)
          }}
          error={error}
        />
      </form>
    </Sheet>
  )
}
