/** Where each day stands on "The year": a column for each week, folded into as many lines as the screen needs. */
import { addDays, type Day, daysBetween, type Period, type WeekStart, weekOf } from './day'

export interface WallLine {
  columns: number
  tiles: { day: Day; column: number; row: number }[]
  /** Month names go above the column in which the month begins. */
  months: { day: Day; column: number }[]
}

export interface WallRoom {
  width: number
  /** Tiles are never smaller than this, as long as four lines are enough for that. */
  tile: number
  /** What the name of a month needs. */
  name: number
}

export function yearWall(
  { start, end }: Period,
  weekStart: WeekStart,
  { width, tile, name }: WallRoom,
): WallLine[] {
  const first = weekOf(start, weekStart).start
  const weeks = Math.floor(daysBetween(first, end) / 7) + 1
  let count = 1
  while (count < 4 && width / Math.ceil(weeks / count) < tile) count++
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
  const apart = Math.ceil((name * columns) / width)
  return lines.map((line) => ({ ...line, months: spaced(line.months, apart) }))
}

/** Leaves out names that would run into the next one. A month that begins here comes before one that began earlier. */
function spaced(months: WallLine['months'], apart: number): WallLine['months'] {
  const [begun, next] = months
  const isTight = begun && next && next.column - begun.column < apart && !begun.day.endsWith('-01')
  const kept: WallLine['months'] = []
  for (const month of isTight ? months.slice(1) : months) {
    const before = kept.at(-1)
    if (!before || month.column - before.column >= apart) kept.push(month)
  }
  return kept
}
