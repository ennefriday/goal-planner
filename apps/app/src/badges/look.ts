import type { BadgeKey } from '@goalwren/domain'
import type { Area } from '@goalwren/ui/areas'
import {
  Flag,
  Flower2,
  Footprints,
  Laugh,
  type LucideIcon,
  Moon,
  MountainSnow,
  Orbit,
  Rainbow,
  Rocket,
  Signpost,
  Smile,
  Sprout,
  Sunrise,
  TreeDeciduous,
  Trees,
} from 'lucide-react'

/**
 * Streaks of days look at the sky, from a sunrise to a year around the sun. Streaks of weeks grow, from a sprout to
 * a wood. The colours are the life areas' own, without the grey one. No two neighbours share one, in three columns or
 * in five, and no deep colour lies beside another.
 */
export const LOOKS: Record<BadgeKey, { icon: LucideIcon; area: Area }> = {
  first_habit: { icon: Footprints, area: 'career' },
  first_goal: { icon: Flag, area: 'health' },
  first_milestone: { icon: Signpost, area: 'relationships' },
  first_full_week: { icon: Rainbow, area: 'mental' },
  streak_days_7: { icon: Sunrise, area: 'education' },
  check_ins_7: { icon: Smile, area: 'mental' },
  streak_weeks_4: { icon: Sprout, area: 'financial' },
  streak_days_30: { icon: Moon, area: 'spiritual' },
  check_ins_30: { icon: Laugh, area: 'health' },
  first_goal_completed: { icon: MountainSnow, area: 'career' },
  streak_weeks_12: { icon: Flower2, area: 'education' },
  streak_days_100: { icon: Rocket, area: 'business' },
  streak_weeks_26: { icon: TreeDeciduous, area: 'relationships' },
  streak_weeks_52: { icon: Trees, area: 'personal' },
  streak_days_365: { icon: Orbit, area: 'financial' },
}
