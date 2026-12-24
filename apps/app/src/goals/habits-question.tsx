import { Button, Sheet } from '@goalwren/ui/components'
import { countOf } from './words'

type HabitsQuestionProps = {
  open: boolean
  onClose: () => void
  title: string
  /** How many habits it is about. */
  count: number
  verb: 'Pause' | 'Resume'
  /** The other answer. */
  leave: string
  onAnswer: (yes: boolean) => void
}

/** Asked once when a goal stops or starts again: do its habits go along? */
export function HabitsQuestion({
  open,
  onClose,
  title,
  count,
  verb,
  leave,
  onAnswer,
}: HabitsQuestionProps) {
  const state = verb === 'Pause' ? 'running' : 'paused'
  const them = count === 1 ? 'it' : 'them'
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      description={`${countOf(count, 'habit')} linked to it ${count === 1 ? 'is' : 'are'} ${state}. ${verb} ${them} too?${verb === 'Pause' ? ' Paused days don’t break a streak.' : ''}`}
      footer={
        <>
          <Button onClick={() => onAnswer(true)}>
            {verb} {count === 1 ? 'the habit' : 'the habits'} too
          </Button>
          <Button variant="quiet" onClick={() => onAnswer(false)}>
            {count === 1 ? leave.replace('them', 'it') : leave}
          </Button>
        </>
      }
    />
  )
}
