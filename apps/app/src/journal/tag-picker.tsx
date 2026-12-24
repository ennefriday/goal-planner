import { InputError } from '@goalwren/data'
import { useData, useLive } from '@goalwren/data/react'
import { Button, Chips, TextField } from '@goalwren/ui/components'
import { useState } from 'react'
import { problemOf } from '../problem'
import { TagsSheet } from './tags-sheet'

type TagPickerProps = { chosen: string[]; onChange: (tagIds: string[]) => void }

/** The tags there are, a field for a new one, and the way to rename or remove them. */
export function TagPicker({ chosen, onChange }: TagPickerProps) {
  const { journal } = useData()
  const { value: tags = [] } = useLive((data) => data.journal.tags(), [])
  const [typed, setTyped] = useState('')
  const [problem, setProblem] = useState<string>()
  const [editing, setEditing] = useState(false)

  const add = async () => {
    if (!typed.trim()) return
    try {
      const id = await journal.createTag(typed)
      setTyped('')
      if (!chosen.includes(id)) onChange([...chosen, id])
    } catch (error) {
      setProblem(error instanceof InputError ? error.message : problemOf(error))
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-h-6 items-center justify-between">
        <span aria-hidden className="font-semibold text-label">
          Tags
        </span>
        {tags.length > 0 && (
          <button
            type="button"
            aria-label="Edit tags"
            onClick={() => setEditing(true)}
            className="pressable -my-3 -mr-2 min-h-11 rounded-sm px-2 font-bold text-label underline decoration-2 underline-offset-4"
          >
            Edit
          </button>
        )}
      </div>
      {tags.length > 0 && (
        <Chips
          label="Tags"
          hideLabel
          multiple
          options={tags.map(({ id, name }) => ({ value: id, label: name }))}
          value={chosen}
          onChange={onChange}
        />
      )}
      <form
        noValidate
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void add()
        }}
      >
        <div className="min-w-0 flex-1">
          <TextField
            label="New tag"
            enterKeyHint="done"
            maxLength={60}
            value={typed}
            error={problem}
            onChange={(event) => {
              setTyped(event.target.value)
              setProblem(undefined)
            }}
          />
        </div>
        {typed.trim() !== '' && (
          <Button type="submit" variant="quiet">
            Add
          </Button>
        )}
      </form>
      <TagsSheet open={editing} onClose={() => setEditing(false)} />
    </div>
  )
}
