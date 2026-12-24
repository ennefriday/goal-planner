/**
 * Writes the licences of the Rust parts of the Windows app into the build, beside those of the npm packages, which Vite
 * writes. Runs after every build of the Windows app (`beforeBuildCommand`). A text that several share is there once.
 */
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const app = join(import.meta.dirname, '..')
type Metadata = {
  packages: { id: string; name: string; version: string; license: string; manifest_path: string }[]
  resolve: {
    root: string
    nodes: { id: string; deps: { pkg: string; dep_kinds: { kind: string | null }[] }[] }[]
  }
  workspace_members: string[]
}
const metadata: Metadata = JSON.parse(
  execFileSync(
    'cargo',
    ['metadata', '--format-version=1', '--locked', '--filter-platform=x86_64-pc-windows-msvc'],
    { cwd: join(app, 'src-tauri'), maxBuffer: 1 << 28, encoding: 'utf8' },
  ),
)

/** What ends up in the program. What only builds or tests it doesn't. */
const nodes = new Map(metadata.resolve.nodes.map((node) => [node.id, node]))
const inside = new Set<string>()
const follow = (id: string) => {
  if (inside.has(id)) return
  inside.add(id)
  for (const { pkg, dep_kinds } of nodes.get(id)?.deps ?? []) {
    if (dep_kinds.some(({ kind }) => kind === null)) follow(pkg)
  }
}
follow(metadata.resolve.root)

const ours = new Set(metadata.workspace_members)
const texts = new Map<string, { text: string; names: Set<string> }>()
const count = new Set<string>()
for (const { id, name, version, license, manifest_path } of metadata.packages) {
  if (!inside.has(id) || ours.has(id)) continue
  const folder = dirname(manifest_path)
  const files = readdirSync(folder).filter((file) => /^(licen[cs]e|copying|notice)/i.test(file))
  const read = files.flatMap((file) => {
    try {
      return [readFileSync(join(folder, file), 'utf8').replaceAll('\r\n', '\n').trim()]
    } catch {
      return [] // a folder
    }
  })
  for (const text of read.length > 0 ? read : [`Licence: ${license}`]) {
    // The same text is often laid out a little differently.
    const key = text.replace(/\s+/g, ' ')
    const known = texts.get(key) ?? { text, names: new Set<string>() }
    known.names.add(`${name} ${version}`)
    texts.set(key, known)
    count.add(id)
  }
}

const parts = [...texts.values()].map(
  ({ text, names }) => `## ${[...names].sort().join(', ')}\n\n${text}`,
)
if (parts.length === 0) throw new Error('No licences found')
writeFileSync(
  join(app, 'dist/licenses-windows.md'),
  `# Licences of the Windows app\n\n${parts.sort().join('\n\n')}\n`,
)
console.log(`Licences of ${count.size} Rust packages written`)
