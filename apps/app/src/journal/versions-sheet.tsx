import type { Entry } from '@goalwren/data'
import { useData, useLive } from '@goalwren/data/react'
import { Button, cx, Sheet, toast } from '@goalwren/ui/components'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { showProblem } from '../problem'

type VersionsSheetProps = { id: string; open: boolean; onClose: () => void }

/** The texts of an entry that was changed on two devices, one under the other. */
export function VersionsSheet({ id, open, onClose }: VersionsSheetProps) {
  const { journal, trash } = useData()
  const navigate = useNavigate()
  const { value: versions = [] } = useLive((data) => data.journal.versions(id), [id])

  const act = async (work: () => Promise<void>) => {
    onClose()
    try {
      await work()
    } catch (error) {
      showProblem(error)
    }
  }
  const keepOnly = (kept: Entry) =>
    act(async () => {
      const others = versions.filter((version) => version.id !== kept.id)
      // First to the one that stays, so nobody sees the open one disappear.
      if (kept.id !== id) {
        await navigate({ to: '/journal/$id', params: { id: kept.id }, replace: true })
      }
      for (const other of others) await journal.trash(other.id)
      toast('The other text is in the trash', {
        onUndo: async () => {
          for (const other of others) {
            await trash.restore('journal_entries', other.id).catch(showProblem)
          }
        },
      })
    })
  const keepBoth = () =>
    act(async () => {
      await journal.keepVersions(id)
      toast('Both are entries of their own now')
    })

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Which text do you want?"
      footer={
        <Button variant="quiet" onClick={() => void keepBoth()}>
          Keep both
        </Button>
      }
    >
      <ul className="flex flex-col gap-4 pb-4">
        {versions.map((version, index) => (
          <Version
            key={version.id}
            version={version}
            name={index === 0 ? 'Written last' : 'Written before that'}
            onKeep={() => void keepOnly(version)}
          />
        ))}
      </ul>
    </Sheet>
  )
}

/** Longer than this, a text starts folded, so both can be seen together. */
const LONG = 500

type VersionProps = { version: Entry; name: string; onKeep: () => void }

function Version({ version: { title, plainText }, name, onKeep }: VersionProps) {
  const text = plainText?.trim() ?? ''
  const long = text.length > LONG || text.split('\n').length > 10
  const [all, setAll] = useState(false)
  return (
    <li className="flex flex-col gap-3 rounded-lg bg-surface p-pad-md">
      <h3 className="font-semibold text-label text-muted">{name}</h3>
      <div>
        {title && <p className="break-words pb-1 font-bold">{title}</p>}
        <p className={cx('whitespace-pre-line break-words', long && !all && 'line-clamp-[8]')}>
          {text}
        </p>
        {long && (
          <button
            type="button"
            aria-expanded={all}
            onClick={() => setAll(!all)}
            className="pressable -mx-2 min-h-11 rounded-sm px-2 font-bold underline decoration-2 underline-offset-4"
          >
            {all ? 'Show less' : 'Show all of it'}
          </button>
        )}
      </div>
      <Button onClick={onKeep}>Keep only this</Button>
    </li>
  )
}
