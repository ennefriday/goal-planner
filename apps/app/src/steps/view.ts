import { create } from 'zustand'

export const VIEWS = [
  { value: 'list', label: 'List' },
  { value: 'timeline', label: 'Timeline' },
  { value: 'progress', label: 'Progress' },
] as const
export type MilestoneView = (typeof VIEWS)[number]['value']

const VIEW_KEY = 'goalwren.plan.view'

function savedView(): MilestoneView {
  try {
    const saved = localStorage.getItem(VIEW_KEY)
    return VIEWS.find(({ value }) => value === saved)?.value ?? 'list'
  } catch {
    return 'list'
  }
}

type StepView = {
  /** How a plan shows its milestones. This device remembers it. */
  view: MilestoneView
  setView: (view: MilestoneView) => void
  /** Plans and milestones the user opened or closed, by id. Kept until the app closes. */
  opened: Record<string, boolean>
  setOpened: (id: string, open: boolean) => void
}

export const useStepView = create<StepView>((set) => ({
  view: savedView(),
  setView: (view) => {
    try {
      localStorage.setItem(VIEW_KEY, view)
    } catch {
      // Storage is blocked. The choice still applies until the app closes.
    }
    set({ view })
  },
  opened: {},
  setOpened: (id, open) => set(({ opened }) => ({ opened: { ...opened, [id]: open } })),
}))
