import { describe, expect, it } from 'vitest'
import { goalIdeas, habitIdeas, IDEAS } from './ideas'
import {
  type AreaColour,
  areaFor,
  goalTitle,
  nextHint,
  toggleArea,
  welcomeStep,
  welcomeWay,
} from './welcome'

describe('the steps', () => {
  it('leave out "Start now?" without a habit, in both directions', () => {
    expect(welcomeWay(true)).toEqual(['areas', 'goal', 'habit', 'start', 'end'])
    expect(welcomeStep('habit', 1, true)).toBe('start')
    expect(welcomeStep('habit', 1, false)).toBe('end')
    expect(welcomeStep('end', -1, true)).toBe('start')
    expect(welcomeStep('end', -1, false)).toBe('habit')
  })

  it('stop at both ends', () => {
    expect(welcomeStep('areas', -1, true)).toBe('areas')
    expect(welcomeStep('end', 1, false)).toBe('end')
  })
})

describe('choosing areas', () => {
  it('keeps the order of tapping, and has room for three', () => {
    expect(toggleArea(['mental'], 'health')).toEqual(['mental', 'health'])
    expect(toggleArea(['mental', 'health', 'career'], 'others')).toBeNull()
    expect(toggleArea(['mental', 'health', 'career'], 'health')).toEqual(['mental', 'career'])
  })
})

describe('areaFor', () => {
  it('follows the choice of areas', () => {
    expect(areaFor('health', ['mental', 'health'])).toBe('health')
    expect(areaFor('health', ['mental'])).toBe('mental')
    expect(areaFor(null, ['mental', 'health'])).toBe('mental')
    expect(areaFor('health', [])).toBe('health')
    expect(areaFor(null, [])).toBeNull()
  })
})

describe('goalTitle', () => {
  it.each([
    ['run 5 km', 'Run 5 km'],
    ['  cook\nfor   everyone ', 'Cook for everyone'],
    ['One day I’ll see the sea', 'See the sea'],
    ["one day, I'll see the sea", 'See the sea'],
    ['ONE DAY I WILL see the sea', 'See the sea'],
    ['… see the sea', 'See the sea'],
    ['One day I’ll ', ''],
    ['one day I’llustrate a book', 'One day I’llustrate a book'],
    ['élever des abeilles', 'Élever des abeilles'],
    ['学会弹吉他', '学会弹吉他'],
    ['أتعلم العزف', 'أتعلم العزف'],
    ['🎸 learn a song', '🎸 learn a song'],
    ['', ''],
  ])('%j becomes %j', (words, title) => expect(goalTitle(words)).toBe(title))
})

describe('the examples', () => {
  const all = Object.values(IDEAS).flat()

  it('are three for each of the ten areas, short, and never the same twice', () => {
    expect(Object.keys(IDEAS)).toHaveLength(10)
    expect(new Set(all.map(({ goal }) => goal)).size).toBe(30)
    expect(new Set(all.map(({ habit }) => habit)).size).toBe(30)
    for (const { goal, habit } of all) {
      expect(goal.length, goal).toBeLessThanOrEqual(42)
      expect(habit.length, habit).toBeLessThanOrEqual(36)
    }
  })

  it('read as the end of "One day I’ll…", and as the name of a habit', () => {
    for (const { goal, habit } of all) {
      expect(goal[0]).toBe(goal[0]?.toLowerCase())
      expect(habit[0]).toBe(habit[0]?.toUpperCase())
      expect(`${goal}${habit}`).not.toMatch(/[.!]$/)
    }
  })
})

describe('which examples are offered', () => {
  const areasOf = (ideas: { area: AreaColour }[]) => ideas.map(({ area }) => area)

  it('takes turns between the chosen areas', () => {
    expect(areasOf(goalIdeas(['career']))).toEqual(['career', 'career', 'career'])
    expect(areasOf(goalIdeas(['mental', 'health']))).toEqual(['mental', 'health', 'mental'])
    expect(areasOf(goalIdeas(['mental', 'health', 'others']))).toEqual([
      'mental',
      'health',
      'others',
    ])
  })

  it('without an area it offers different ones', () => {
    expect(new Set(areasOf(goalIdeas([]))).size).toBe(3)
    expect(new Set(areasOf(habitIdeas([], null))).size).toBe(3)
  })

  it('puts the habit that belongs to the goal first, and fits the others to its area', () => {
    const goal = { words: ' touch my toes again', area: 'health' } as const
    const ideas = habitIdeas(['mental', 'health'], goal)
    expect(ideas[0]).toEqual({ area: 'health', words: 'Stretch for two minutes', when: 'evening' })
    expect(areasOf(ideas)).toEqual(['health', 'health', 'health'])
    expect(new Set(ideas.map(({ words }) => words)).size).toBe(3)
  })

  it('goes by the area for a goal in the user’s own words', () => {
    const ideas = habitIdeas(['mental'], { words: 'build a boat', area: 'others' })
    expect(areasOf(ideas)).toEqual(['others', 'others', 'others'])
    expect(areasOf(habitIdeas(['mental'], { words: 'build a boat', area: null }))[0]).toBe('mental')
  })
})

describe('the hint after it', () => {
  const none = { goal: false, habit: false, check_in: false, journal: false }
  const early = { welcomed: '2026-12-23', today: '2026-12-24' }

  it('is the first thing that is missing', () => {
    expect(nextHint(none, early)).toBe('goal')
    expect(nextHint({ ...none, goal: true }, early)).toBe('habit')
    expect(nextHint({ ...none, goal: true, habit: true }, early)).toBe('check_in')
    expect(nextHint({ ...none, goal: true, habit: true, check_in: true }, early)).toBe('journal')
    expect(nextHint({ goal: true, habit: true, check_in: true, journal: true }, early)).toBeNull()
  })

  it('is gone after two weeks', () => {
    expect(nextHint(none, { welcomed: '2026-12-23', today: '2027-01-05' })).toBe('goal')
    expect(nextHint(none, { welcomed: '2026-12-23', today: '2027-01-06' })).toBeNull()
  })
})
