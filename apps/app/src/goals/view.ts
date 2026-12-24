import type { GoalChoice } from '@goalwren/data'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const NO_FILTER = { status: 'all', areaId: null } as const

type View = GoalChoice & {
  layout: 'cards' | 'list'
  set: (change: Partial<GoalChoice & Pick<View, 'layout'>>) => void
}

/**
 * How this device shows the goals. The look and the order are kept for good. A filter only lasts until the
 * app closes, so goals never seem to be missing the next day.
 */
export const useGoalView = create<View>()(
  persist((set) => ({ ...NO_FILTER, sort: 'own', layout: 'cards', set }), {
    name: 'goalwren.goals.view',
    partialize: ({ layout, sort }) => ({ layout, sort }),
  }),
)
