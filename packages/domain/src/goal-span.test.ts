import { describe, expect, it } from 'vitest'
import { type GoalChange, moveOver, wasInProgress } from './goal-span'

const MARCH = { start: '2026-03-01', end: '2026-03-31' }

describe('was it in progress', () => {
  const was = (changes: GoalChange[], addedOn = '2026-01-10') =>
    wasInProgress(addedOn, changes, MARCH)

  it('from the day it was added', () => {
    expect(was([])).toBe(true)
    expect(was([], '2026-03-31')).toBe(true)
    expect(was([], '2026-04-01')).toBe(false)
  })

  it('until it was completed, cancelled, put on hold or archived', () => {
    for (const to of ['completed', 'cancelled', 'on_hold', 'archived'] as const) {
      expect(was([{ day: '2026-02-28', to }]), to).toBe(false)
      expect(was([{ day: '2026-03-01', to }]), to).toBe(true)
      expect(was([{ day: '2026-04-02', to }]), to).toBe(true)
    }
  })

  it('again once it was reopened or taken out of the archive', () => {
    expect(
      was([
        { day: '2026-02-01', to: 'completed' },
        { day: '2026-03-20', to: 'in_progress' },
      ]),
    ).toBe(true)
    expect(
      was([
        { day: '2026-02-01', to: 'completed' },
        { day: '2026-04-20', to: 'in_progress' },
      ]),
    ).toBe(false)
    expect(
      was([
        { day: '2026-02-01', to: 'archived' },
        { day: '2026-02-20', to: 'unarchived' },
      ]),
    ).toBe(true)
  })

  it('not while it is archived, whatever its status becomes', () => {
    expect(
      was([
        { day: '2026-02-01', to: 'on_hold' },
        { day: '2026-02-02', to: 'archived' },
        { day: '2026-03-02', to: 'in_progress' },
      ]),
    ).toBe(false)
  })
})

describe('how far it moved', () => {
  it('starts with the last value before the period and holds the last one to the end', () => {
    const days = [
      { day: '2026-01-02', percent: 10 },
      { day: '2026-02-20', percent: 30 },
      { day: '2026-03-05', percent: 35 },
      { day: '2026-03-09', percent: 42 },
      { day: '2026-04-01', percent: 90 },
    ]
    expect(moveOver(days, MARCH)).toEqual({
      points: [
        { day: '2026-02-28', percent: 30 },
        { day: '2026-03-05', percent: 35 },
        { day: '2026-03-09', percent: 42 },
        { day: '2026-03-31', percent: 42 },
      ],
      moved: 12,
    })
  })

  it('goes down when steps were added', () => {
    const days = [
      { day: '2026-02-20', percent: 50 },
      { day: '2026-03-31', percent: 40 },
    ]
    expect(moveOver(days, MARCH)).toEqual({
      points: [
        { day: '2026-02-28', percent: 50 },
        { day: '2026-03-31', percent: 40 },
      ],
      moved: -10,
    })
  })

  it('is a flat line when nothing changed', () => {
    expect(moveOver([{ day: '2025-02-20', percent: 50 }], MARCH)).toEqual({
      points: [
        { day: '2026-02-28', percent: 50 },
        { day: '2026-03-31', percent: 50 },
      ],
      moved: 0,
    })
  })

  it('starts at nothing before the first day of a new goal', () => {
    expect(moveOver([{ day: '2026-03-10', percent: 25 }], MARCH)).toEqual({
      points: [
        { day: '2026-03-09', percent: 0 },
        { day: '2026-03-10', percent: 25 },
        { day: '2026-03-31', percent: 25 },
      ],
      moved: 25,
    })
  })

  it('takes a change on the first day as part of the period', () => {
    const days = [
      { day: '2026-02-28', percent: 10 },
      { day: '2026-03-01', percent: 20 },
    ]
    expect(moveOver(days, MARCH)?.moved).toBe(10)
  })

  it('has nothing to say before the first value', () => {
    expect(moveOver([], MARCH)).toBeNull()
    expect(moveOver([{ day: '2026-04-01', percent: 5 }], MARCH)).toBeNull()
  })
})
