import type { TagUse } from '@goalwren/data'
import { useData, useLive } from '@goalwren/data/react'
import { IconButton, Sheet, toast } from '@goalwren/ui/components'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { problemOf, showProblem } from '../problem'
import { entriesWords } from './words'

/** Renames and removes tags. */
export function TagsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { value: tags } = useLive((data) => data.journal.tagUse(), [])
  return (
    <Sheet open={open} onClose={onClose} title="Edit tags">
      {tags?.length === 0 ? (
        <p className="pb-4 text-muted">You have no tags.</p>
      ) : (
        <ul aria-label="Tags" className="pb-2">
          {tags?.map((tag) => (
            <TagLine key={tag.id} tag={tag} />
          ))}
        </ul>
      )}
    </Sheet>
  )
}

function TagLine({ tag }: { tag: TagUse }) {
  const { journal } = useData()
  const [typed, setTyped] = useState<string>()
  const [problem, setProblem] = useState<string>()

  const rename = async () => {
    if (typed === undefined) return
    if (typed.trim() && typed.trim() !== tag.name) {
      try {
        await journal.renameTag(tag.id, typed)
      } catch (error) {
        return setProblem(problemOf(error))
      }
    }
    setTyped(undefined)
    setProblem(undefined)
  }
  const remove = async () => {
    try {
      await journal.removeTag(tag.id)
      toast('Tag removed. Its entries stay.', {
        onUndo: () => void journal.restoreTag(tag.id).catch(showProblem),
      })
    } catch (error) {
      showProblem(error)
    }
  }

  return (
    <li className="flex items-center gap-2 border-line border-b py-2 last:border-b-0">
      <div className="min-w-0 flex-1">
        <input
          aria-label={`Name of the tag ${tag.name}`}
          aria-invalid={problem ? true : undefined}
          maxLength={60}
          autoComplete="off"
          enterKeyHint="done"
          value={typed ?? tag.name}
          onChange={(event) => {
            setTyped(event.target.value)
            setProblem(undefined)
          }}
          onBlur={() => void rename()}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
          className="min-h-11 w-full rounded-sm bg-transparent px-2 font-semibold caret-ink"
        />
        <p role={problem ? 'alert' : undefined} className="px-2 text-label text-muted">
          {problem ?? entriesWords(tag.entries)}
        </p>
      </div>
      <IconButton
        icon={Trash2}
        label={`Remove the tag ${tag.name}`}
        onClick={() => void remove()}
      />
    </li>
  )
}
