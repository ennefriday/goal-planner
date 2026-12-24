/** A wall of tiles, each as large as its share of the whole. */

export interface Box {
  width: number
  height: number
}
export interface Placed extends Box {
  x: number
  y: number
}

/**
 * Fills a box with one tile for each value, in their order, and keeps the tiles as close to squares as it can. The area
 * of each is exactly its share. It lays rows along the shorter side of what is left, and starts a new one when another
 * tile would make the row's tiles narrower (Bruls, Huizing and Van Wijk, "Squarified treemaps").
 */
export function treemapOf(values: readonly number[], { width, height }: Box): Placed[] {
  const total = values.reduce((sum, value) => sum + value, 0)
  const areas = values.map((value) => (value / total) * width * height)
  const tiles: Placed[] = []
  let left: Placed = { x: 0, y: 0, width, height }
  for (let from = 0; from < areas.length; ) {
    const along = Math.min(left.width, left.height)
    let to = from + 1
    while (
      to < areas.length &&
      worst(areas.slice(from, to + 1), along) <= worst(areas.slice(from, to), along)
    )
      to++
    const row = areas.slice(from, to)
    const sum = row.reduce((a, b) => a + b, 0)
    const isUpright = left.width >= left.height
    const deep = sum / along
    let at = 0
    for (const area of row) {
      const long = area / deep
      tiles.push(
        isUpright
          ? { x: left.x, y: left.y + at, width: deep, height: long }
          : { x: left.x + at, y: left.y, width: long, height: deep },
      )
      at += long
    }
    left = isUpright
      ? { ...left, x: left.x + deep, width: left.width - deep }
      : { ...left, y: left.y + deep, height: left.height - deep }
    from = to
  }
  return tiles
}

/** How far the longest tile of a row is from a square. */
function worst(row: readonly number[], along: number): number {
  const deep = row.reduce((sum, area) => sum + area, 0) / along
  return Math.max(...row.map((area) => Math.max(area / deep / deep, (deep * deep) / area)))
}

export interface WallTile<T> extends Placed {
  /** One, or all those that are too small to be read on their own. */
  items: T[]
  value: number
}

/**
 * The wall with the largest first. The smallest ones share the last tile when they would be too small to read, with as
 * few in it as it takes. Beside one that is nearly everything, even that tile can stay too small. Then the screen has
 * to name what is in it somewhere else.
 */
export function wallOf<T extends { value: number }>(
  items: readonly T[],
  box: Box,
  isReadable: (tile: WallTile<T>) => boolean,
): WallTile<T>[] {
  const sorted = items.filter(({ value }) => value > 0).sort((a, b) => b.value - a.value)
  const wallWith = (alone: number) => {
    const groups = sorted.slice(0, alone).map((item) => [item])
    if (alone < sorted.length) groups.push(sorted.slice(alone))
    const values = groups.map((group) => group.reduce((sum, { value }) => sum + value, 0))
    return treemapOf(values, box).map((tile, index) => ({
      ...tile,
      items: groups[index] ?? [],
      value: values[index] ?? 0,
    }))
  }
  let wall = wallWith(sorted.length)
  // The largest always stands alone. A shared tile for a single one would hide its name and win nothing.
  for (let alone = sorted.length - 2; alone > 0 && !wall.every(isReadable); alone--) {
    wall = wallWith(alone)
  }
  return wall
}
