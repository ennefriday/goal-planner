/**
 * Makes the page's pictures of the app from the ones that apps/app/e2e/landing/shots.spec.ts takes:
 *   pnpm --filter @goalwren/landing images <folder with the PNGs>
 */
import { mkdir, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import { WIDTHS } from '../src/lib/shots.ts'

const [from] = process.argv.slice(2)
if (!from) throw new Error('Say which folder the PNGs are in.')
const to = join(import.meta.dirname, '../src/images')
await mkdir(to, { recursive: true })
for (const file of (await readdir(from)).filter((name) => /^[pd]-.*\.png$/.test(name))) {
  const kind = file.startsWith('p-') ? 'phone' : 'desk'
  await Promise.all(
    WIDTHS[kind].map((width) =>
      sharp(join(from, file))
        .resize({ width })
        .webp({ quality: 84, effort: 6 })
        .toFile(join(to, `${file.slice(0, -4)}-${width}.webp`)),
    ),
  )
}
