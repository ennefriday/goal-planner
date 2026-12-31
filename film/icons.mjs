/** Takes the icons that the films use out of the app's own library: node icons.mjs */
import { readFileSync, writeFileSync } from 'node:fs'

const NAMES =
  'check plus flame heart-pulse graduation-cap briefcase store wallet users brain user shapes bell lock book-open wifi-off wifi cloud arrow-down flag target calendar-days calendar-check repeat list-checks search smile smartphone laptop monitor milestone route star trash-2 download shield moon sun mouse-pointer-click clock footprints droplets pen-line sparkles chart-column circle-help link x chevron-right undo-2 timer pause archive copy circle-check globe keyboard palette fingerprint-pattern tag heading list text-quote folder leaf map corner-down-left mouse-pointer-2 house sprout file-text rotate-ccw'.split(
    ' ',
  )
const icons = {}
const at = (name) =>
  new URL(`../apps/app/node_modules/lucide-react/dist/esm/icons/${name}.mjs`, import.meta.url)
for (const name of NAMES) {
  // An old name only points to the new one.
  const [, now = name] = /from '\.\/([\w-]+)\.mjs'/.exec(readFileSync(at(name), 'utf8')) ?? []
  const { node } = (await import(at(now))).__iconData
  icons[name] = node.map(([tag, { key: _, ...rest }]) => [tag, rest])
}
const names = NAMES.map((name) => `'${name}'`).join(' | ')
writeFileSync(
  new URL('src/icons.ts', import.meta.url),
  `// Made by icons.mjs from lucide-react (ISC licence).
export type IconName = ${names}
type Node = [tag: string, attributes: Record<string, string | number>]
export const ICONS = ${JSON.stringify(icons)} as unknown as Record<IconName, Node[]>
`,
)
console.log(NAMES.length, 'icons')
