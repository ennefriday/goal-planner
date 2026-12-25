/**
 * Styles that differ from one child to the next, such as the height of each bar. The security policy allows no `style` on
 * an element, only what the build has seen (src/build/files.ts).
 */
export const eachChild = <T>(parent: string, items: readonly T[], css: (item: T) => string) =>
  items.map((item, i) => `${parent}>:nth-child(${i + 1}){${css(item)}}`).join('')
