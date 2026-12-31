// biome-ignore-all lint: a tool, not a test. Puts the places of all pictures into one file:
//   node apps/app/e2e/film/join.ts <folder>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const out = process.argv[2] ?? process.env.FILM
const all: Record<string, unknown> = {}
for (const file of readdirSync(`${out}/json`).sort()) {
  all[file.replace('.json', '')] = JSON.parse(readFileSync(`${out}/json/${file}`, 'utf8'))
}
writeFileSync(`${out}/footage.json`, `${JSON.stringify(all, null, 1)}\n`)
console.log(`${Object.keys(all).length} pictures`)
