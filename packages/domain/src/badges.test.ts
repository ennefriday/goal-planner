import { describe, expect, it } from 'vitest'
import { BADGES, badgeWords, isBadge, rewardWords } from './badges'

describe('the words of a badge', () => {
  it('say how each one is earned, and what it was for', () => {
    const names = BADGES.map((key) => badgeWords(key).name)
    expect(names).toEqual([
      'First habit',
      'First goal',
      'First milestone',
      'Full week',
      '7 days',
      '7 check-ins',
      '4 weeks',
      '30 days',
      '30 check-ins',
      'Goal reached',
      '12 weeks',
      '100 days',
      '26 weeks',
      '52 weeks',
      '365 days',
    ])
    for (const key of BADGES) {
      const { how, what } = badgeWords(key, 'Pray')
      for (const words of [how, what]) {
        expect(words).toMatch(/^[A-Z].*\.$/)
        expect(words).not.toMatch(/undefined|NaN|miss|lost|broke|fail/i)
      }
    }
  })

  it('name the habit, goal or milestone that earned it', () => {
    expect(badgeWords('first_habit', 'Pray').what).toBe('You did “Pray” for the first time.')
    expect(badgeWords('first_goal', 'Run a marathon').what).toBe(
      'You set your first goal: “Run a marathon”.',
    )
    expect(badgeWords('first_milestone', 'Run 10 km').what).toBe('You reached “Run 10 km”.')
    expect(badgeWords('first_goal_completed', 'Run a marathon').what).toBe(
      'You reached “Run a marathon”.',
    )
    expect(badgeWords('streak_days_30', 'Pray').what).toBe('A 30 day streak with “Pray”.')
    expect(badgeWords('streak_weeks_4', 'Swim').what).toBe('A 4 week streak with “Swim”.')
  })

  it('read well without a name', () => {
    expect(badgeWords('first_habit').what).toBe('You did a habit for the first time.')
    expect(badgeWords('first_goal').what).toBe('You set your first goal.')
    expect(badgeWords('first_milestone').what).toBe('You reached your first milestone.')
    expect(badgeWords('streak_days_7').what).toBe('A 7 day streak.')
  })

  it('knows the badges of this version only', () => {
    expect(isBadge('streak_days_100')).toBe(true)
    expect(isBadge('streak_days_1000')).toBe(false)
  })
})

describe('the card for new badges', () => {
  it('says what one was for', () => {
    expect(rewardWords([{ key: 'streak_days_7', item: 'Pray' }])).toEqual({
      title: '7 days',
      line: 'A 7 day streak with “Pray”.',
    })
  })

  it('names several together', () => {
    const [a, b, c] = ['first_habit', 'streak_days_7', 'first_full_week'] as const
    expect(rewardWords([{ key: a }, { key: b }])).toEqual({
      title: '2 new badges',
      line: 'First habit and 7 days.',
    })
    expect(rewardWords([{ key: a }, { key: b }, { key: c }]).line).toBe(
      'First habit, 7 days and Full week.',
    )
  })
})
