import type { GoalDetails } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { numberWords, parseNumber } from '@goalwren/domain'
import { Button, Sheet, TextField } from '@goalwren/ui/components'
import { type FormEvent, useId, useRef, useState } from 'react'
import { problemOf } from '../problem'

type UpdateSheetProps = { details: GoalDetails; open: boolean; onClose: () => void }

/** Says how far a goal is now, by its number or by hand. Give it a new `key` each time it opens. */
export function UpdateSheet({ details, open, onClose }: UpdateSheetProps) {
  const { goal, measure } = details
  const data = useData()
  const byHand = measure.mode === 'manual'
  const before =
    measure.mode === 'number' ? (measure.current ?? measure.start ?? 0) : (details.progress ?? 0)
  const [value, setValue] = useState(String(before))
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const id = useId()

  const change = (next: string) => {
    setValue(next)
    setError(undefined)
  }
  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      const number = parseNumber(value)
      if (byHand) await data.goals.update(goal.id, { manualProgress: number })
      else await data.goals.addUpdate(goal.id, { value: number })
      onClose()
    } catch (problem) {
      setError(problemOf(problem))
      field.current?.focus()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="How far are you now?"
      initialFocus={field}
      footer={
        <Button type="submit" form={id} loading={saving}>
          Save
        </Button>
      }
    >
      <form id={id} noValidate onSubmit={save} className="pb-2">
        {byHand ? (
          <div className="flex flex-col gap-1">
            <output htmlFor={`${id}-percent`} className="font-extrabold text-display leading-none">
              {value}%
            </output>
            <input
              ref={field}
              id={`${id}-percent`}
              type="range"
              aria-label="Progress"
              aria-valuetext={`${value}%`}
              value={value}
              onChange={(event) => change(event.target.value)}
              className="slider"
              style={{ '--at': Number(value) / 100 } as React.CSSProperties}
            />
          </div>
        ) : (
          <TextField
            ref={field}
            label="New number"
            help={
              measure.mode === 'number' && measure.target !== null
                ? `The target is ${numberWords(measure.target)} ${goal.numberUnit ?? ''}`
                    .trim()
                    .concat('.')
                : undefined
            }
            inputMode="decimal"
            value={value}
            onFocus={(event) => event.target.select()}
            onChange={(event) => change(event.target.value)}
            error={error}
          />
        )}
      </form>
    </Sheet>
  )
}
