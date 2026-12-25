import type { Area } from '@goalwren/ui/areas'

/** Each line is a possible step under a goal. */
export interface Plan {
  area: Area
  milestones: string[]
  task: string
  habit: string
}

/** The examples have a plan of their own. */
export const GOALS: Record<string, Plan> = {
  'run 10 km': {
    area: 'health',
    milestones: ['Run 3 km without stopping', 'Run 5 km', 'Run 8 km'],
    task: 'Buy running shoes',
    habit: 'Run, three times a week',
  },
  'pass my exam': {
    area: 'education',
    milestones: ['Finish the mathematics syllabus', 'Sit 10 mock exams'],
    task: 'Past questions: algebra',
    habit: 'Read for 20 minutes',
  },
  'save for a house': {
    area: 'financial',
    milestones: ['Save the first tenth', 'Reach halfway'],
    task: 'Open a savings account',
    habit: 'Write down what I spend',
  },
  'call home more': {
    area: 'relationships',
    milestones: ['A month without a gap'],
    task: 'Ask Mum when she’s free',
    habit: 'Call Mum',
  },
}

export const FIRST_GOAL = 'run 10 km'

/** What the visitor writes gets questions, not guesses. */
const OPEN: Plan = {
  area: 'personal',
  milestones: ['What would halfway look like?'],
  task: 'What can you do this week?',
  habit: 'What could you do every day?',
}

export const planFor = (goal: string): Plan => GOALS[goal.trim().toLowerCase()] ?? OPEN

export const AMOUNTS = ['One habit', 'Add a task', 'Add milestones'] as const

export interface Step {
  kind: 'Habit' | 'Task' | 'Milestone' | 'Goal'
  name: string
}

/** From the habit up to the goal. `amount` is how much plan there is: the place in `AMOUNTS`. */
export function stepsTo(goal: string, amount: number): Step[] {
  const { habit, task, milestones } = planFor(goal)
  const steps: Step[] = [{ kind: 'Habit', name: habit }]
  if (amount > 0) steps.push({ kind: 'Task', name: task })
  if (amount > 1) for (const name of milestones) steps.push({ kind: 'Milestone', name })
  const words = goal.trim()
  steps.push({ kind: 'Goal', name: words.slice(0, 1).toUpperCase() + words.slice(1) })
  return steps
}
