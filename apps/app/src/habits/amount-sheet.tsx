import type { Habit } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { addAmount, numberWords, parseNumber } from '@goalwren/domain'
import { Button, buttonClass, NumberField, Sheet } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { type FormEvent, useId, useRef, useState } from 'react'
import { problemOf } from '../problem'

export interface AmountToSet {
  habit: Habit
  day: string
  amount: number | null
  targetAmount: number | null
}

type AmountSheetProps = {
  open: boolean
  onClose: () => void
  item: AmountToSet
  /** Offers the way to the habit's own page. */
  link?: boolean
}

/** Types a day's total. Give it a new `key` each time it opens. */
export function AmountSheet({ open, onClose, item, link }: AmountSheetProps) {
  const { habit, day, amount, targetAmount } = item
  const data = useData()
  const [value, setValue] = useState(String(amount ?? 0))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const id = useId()

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      await data.habits.setAmount(habit.id, parseNumber(value), day)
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
      title={habit.name}
      initialFocus={field}
      footer={
        <>
          <Button type="submit" form={id} loading={saving}>
            Save amount
          </Button>
          {link && (
            <Link to="/habits/$id" params={{ id: habit.id }} className={buttonClass('quiet')}>
              Open habit
            </Link>
          )}
        </>
      }
    >
      <form id={id} noValidate onSubmit={save} className="pb-2">
        <NumberField
          ref={field}
          label={`Done so far${habit.unit ? `, in ${habit.unit}` : ''}`}
          help={targetAmount === null ? undefined : `The goal is ${numberWords(targetAmount)}.`}
          value={value}
          step={habit.step ?? 1}
          add={addAmount}
          onFocus={(event) => event.target.select()}
          onChange={(next) => {
            setValue(next)
            setError('')
          }}
          error={error}
        />
      </form>
    </Sheet>
  )
}
