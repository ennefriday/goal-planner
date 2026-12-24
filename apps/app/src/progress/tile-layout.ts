/** On both sides together, and the icon with the room beside it. In rem, as in the classes of the tile. */
const PADDING = 1.25
const ICON = 1.75

let pen: CanvasRenderingContext2D | null | undefined

/** How wide words are in the app's own font, in pixels. */
function widthOf(words: string, weight: number, size: number): number {
  pen ??= document.createElement('canvas').getContext('2d')
  if (!pen) return words.length * size
  pen.font = `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`
  return pen.measureText(words).width
}

/** Words on the page, to see how large text really is. A phone can make it larger without any style knowing. */
export const PROBE = 'Health and fitness'

/** What 1rem of text comes to in pixels, from how wide those words are at that size. */
export const textSizeOf = (width: number) => (width / widthOf(PROBE, 600, 100)) * 100

/**
 * How the number and the name fit on a tile: one above the other, or side by side when it is flat. Null when no word
 * could be read in full.
 */
export function tileLayout(
  width: number,
  height: number,
  name: string,
  value: string,
  rem: number,
): 'stacked' | 'line' | null {
  const inside = { width: width - PADDING * rem, height: height - PADDING * rem }
  const [label, title] = [0.875 * rem, 1.25 * rem]
  const nameWide = widthOf(name, 600, label) + 1
  const valueWide = widthOf(value, 800, title) + 1
  const longestWord = Math.max(...name.split(/\s/).map((word) => widthOf(word, 600, label) + 1))
  const lines = nameWide <= inside.width ? 1 : 2
  const high = title * 1.5 + lines * label * 1.25
  if (inside.width >= Math.max(longestWord, valueWide + ICON * rem) && inside.height >= high) {
    return 'stacked'
  }
  const isFlat = inside.width >= valueWide + 0.5 * rem + nameWide && inside.height >= title * 1.15
  return isFlat ? 'line' : null
}
