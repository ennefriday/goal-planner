/** Where each day stands on "The year": a column for each week, folded into as many lines as the screen needs. */
import { addDays, type Day, daysBetween, type Period, type WeekStart, weekOf } from './day'

export interface WallLine {
  columns: number
  tiles: { day: Day; column: number; row: number }[]
  /** Month names go above the column in which the month begins. */
  months: { day: Day; column: number }[]
}

/** A month's name needs the room of this many columns. */
const NAME = 3

/** Tiles are never smaller than `least`, in the unit of `width`, as long as four lines are enough for that. */
export function yearWall(
  { start, end }: Period,
  weekStart: WeekStart,
  width: number,
  least: number,
): WallLine[] {
  const first = weekOf(start, weekStart).start
  const weeks = Math.floor(daysBetween(first, end) / 7) + 1
  let count = 1
  while (count < 4 && width / Math.ceil(weeks / count) < least) count++
  const columns = Math.ceil(weeks / count)

  const lines: WallLine[] = Array.from({ length: count }, () => ({
    columns,
    tiles: [],
    months: [],
  }))
  for (let day = start; day <= end; day = addDays(day, 1)) {
    const at = daysBetween(first, day)
    const week = Math.floor(at / 7)
    const column = week % columns
    const line = lines[Math.floor(week / columns)]
    if (!line) continue
    // A line that begins in the middle of a month says which one it is.
    if (day.endsWith('-01') || line.tiles.length === 0) line.months.push({ day, column })
    line.tiles.push({ day, column, row: at % 7 })
  }
  for (const line of lines) {
    // When the next month begins too soon, that name would run into this one.
    const [begun, next] = line.months
    if (begun && next && next.column - begun.column < NAME) line.months.shift()
  }
  return lines
}
