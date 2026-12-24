/** Every badge there is, and what is said about each. What was missed is never mentioned. */

export const DAY_STREAKS = [7, 30, 100, 365] as const
export const WEEK_STREAKS = [4, 12, 26, 52] as const
export const CHECK_INS = [7, 30] as const

export type BadgeKey =
  | 'first_habit'
  | 'first_goal'
  | 'first_milestone'
  | 'first_goal_completed'
  | 'first_full_week'
  | `streak_days_${(typeof DAY_STREAKS)[number]}`
  | `streak_weeks_${(typeof WEEK_STREAKS)[number]}`
  | `check_ins_${(typeof CHECK_INS)[number]}`

/** Roughly in the order people earn them, so that the colour spreads from the first one on. */
export const BADGES: readonly BadgeKey[] = [
  'first_habit',
  'first_goal',
  'first_milestone',
  'first_full_week',
  'streak_days_7',
  'check_ins_7',
  'streak_weeks_4',
  'streak_days_30',
  'check_ins_30',
  'first_goal_completed',
  'streak_weeks_12',
  'streak_days_100',
  'streak_weeks_26',
  'streak_weeks_52',
  'streak_days_365',
]

/** False for a badge that only a newer version of the app knows. */
export const isBadge = (key: string): key is BadgeKey => (BADGES as readonly string[]).includes(key)

interface BadgeWords {
  name: string
  /** How to earn it. */
  how: string
  /** What it was for. `item` is the habit, goal or milestone that earned it, by its name on that day. */
  what: (item?: string) => string
}

const FIRSTS: Record<Extract<BadgeKey, `first_${string}`>, BadgeWords> = {
  first_habit: {
    name: 'First habit',
    how: 'Do a habit once.',
    what: (item) => `You did ${item ?? 'a habit'} for the first time.`,
  },
  first_goal: {
    name: 'First goal',
    how: 'Set a goal.',
    what: (item) => `You set your first goal${item ? `: ${item}` : ''}.`,
  },
  first_milestone: {
    name: 'First milestone',
    how: 'Complete a milestone.',
    what: (item) => `You reached ${item ?? 'your first milestone'}.`,
  },
  first_goal_completed: {
    name: 'Goal reached',
    how: 'Complete a goal.',
    what: (item) => `You reached ${item ?? 'your goal'}.`,
  },
  first_full_week: {
    name: 'Full week',
    how: 'Do every planned habit for a whole week.',
    what: () => 'You did every planned habit for a whole week.',
  },
}

const isFirst = (key: BadgeKey): key is keyof typeof FIRSTS => key in FIRSTS

const quoted = (name: string | undefined) => (name ? `“${name}”` : undefined)

/** The words of a badge. `item` is the name kept with it when it was earned. */
export function badgeWords(
  key: BadgeKey,
  item?: string,
): { name: string; how: string; what: string } {
  const it = quoted(item)
  if (isFirst(key)) {
    const { name, how, what } = FIRSTS[key]
    return { name, how, what: what(it) }
  }
  const count = Number(key.slice(key.lastIndexOf('_') + 1))
  if (key.startsWith('check_ins_')) {
    return {
      name: `${count} check-ins`,
      how: `Check in on ${count} days.`,
      what: `You checked in on ${count} days.`,
    }
  }
  const unit = key.startsWith('streak_days_') ? 'day' : 'week'
  return {
    name: `${count} ${unit}s`,
    how:
      unit === 'day'
        ? `Reach a ${count} day streak.`
        : `Reach a ${count} week streak with a habit you do a few times a week.`,
    what: `A ${count} ${unit} streak${it ? ` with ${it}` : ''}.`,
  }
}

const joined = (words: string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`

/** What the card says when badges are earned: one by what it was for, several by their names. */
export function rewardWords(earned: readonly { key: BadgeKey; item?: string }[]): {
  title: string
  line: string
} {
  const words = earned.map(({ key, item }) => badgeWords(key, item))
  const [only] = words
  if (only && words.length === 1) return { title: only.name, line: only.what }
  return { title: `${words.length} new badges`, line: `${joined(words.map(({ name }) => name))}.` }
}
