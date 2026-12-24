import type { Row } from '@goalwren/data'
import {
  Ban,
  CircleCheck,
  CirclePlay,
  type LucideIcon,
  Pause,
  PencilLine,
  RotateCcw,
} from 'lucide-react'

export interface StatusChange<S extends string> {
  to: S
  /** The button. */
  label: string
  /** The message once it is saved. */
  done: string
  icon: LucideIcon
}

type PlanStatus = Row<'plans'>['status']
type MilestoneStatus = Row<'milestones'>['status']

const plan = {
  start: { to: 'active', label: 'Start plan', done: 'Plan started', icon: CirclePlay },
  resume: { to: 'active', label: 'Resume plan', done: 'Plan resumed', icon: CirclePlay },
  reopen: { to: 'active', label: 'Reopen plan', done: 'Plan reopened', icon: RotateCcw },
  draft: { to: 'draft', label: 'Back to draft', done: 'Plan is a draft again', icon: PencilLine },
  hold: { to: 'on_hold', label: 'Put on hold', done: 'Plan is on hold', icon: Pause },
  complete: { to: 'completed', label: 'Complete plan', done: 'Plan completed', icon: CircleCheck },
  cancel: { to: 'cancelled', label: 'Cancel plan', done: 'Plan cancelled', icon: Ban },
} as const satisfies Record<string, StatusChange<PlanStatus>>

/** What a plan can change to, the most likely one first. */
export const PLAN_CHANGES: Record<PlanStatus, readonly StatusChange<PlanStatus>[]> = {
  draft: [plan.start, plan.complete, plan.cancel],
  active: [plan.complete, plan.hold, plan.draft, plan.cancel],
  on_hold: [plan.resume, plan.complete, plan.cancel],
  completed: [plan.reopen],
  cancelled: [plan.reopen],
}
export const COMPLETE_PLAN = plan.complete
/** The one change that a plan at rest is waiting for. */
export const NEXT_FOR_PLAN: Record<PlanStatus, StatusChange<PlanStatus> | null> = {
  draft: plan.start,
  active: null,
  on_hold: plan.resume,
  completed: plan.reopen,
  cancelled: plan.reopen,
}

const milestone = {
  start: {
    to: 'in_progress',
    label: 'Mark as started',
    done: 'Milestone started',
    icon: CirclePlay,
  },
  notYet: { to: 'not_started', label: 'Mark as not started', done: 'Not started', icon: RotateCcw },
  reopen: {
    to: 'not_started',
    label: 'Reopen milestone',
    done: 'Milestone reopened',
    icon: RotateCcw,
  },
  complete: {
    to: 'completed',
    label: 'Complete milestone',
    done: 'Milestone completed',
    icon: CircleCheck,
  },
  cancel: { to: 'cancelled', label: 'Cancel milestone', done: 'Milestone cancelled', icon: Ban },
} as const satisfies Record<string, StatusChange<MilestoneStatus>>

export const MILESTONE_CHANGES: Record<MilestoneStatus, readonly StatusChange<MilestoneStatus>[]> =
  {
    not_started: [milestone.complete, milestone.start, milestone.cancel],
    in_progress: [milestone.complete, milestone.notYet, milestone.cancel],
    completed: [milestone.reopen],
    cancelled: [milestone.reopen],
  }
export const COMPLETE_MILESTONE = milestone.complete
export const REOPEN_MILESTONE = milestone.reopen
