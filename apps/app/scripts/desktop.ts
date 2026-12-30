/**
 * Builds the Windows app. Tauri takes its security policy from tauri.conf.json, which can't know whether there is an
 * address for crash reports. When there is one, this adds it. Everything after the name goes on to Tauri.
 *
 *   node scripts/desktop.ts <for tauri build>
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { OUR_CRASH_REPORTS } from '../../../packages/platform/src/known.ts'
import { windowsPolicy } from '../policy.ts'

const reports = process.env.VITE_CRASH_REPORTS ?? OUR_CRASH_REPORTS
const policy = { app: { security: { csp: windowsPolicy(reports) } } }
const { status } = spawnSync(
  process.execPath,
  [
    createRequire(import.meta.url).resolve('@tauri-apps/cli/tauri.js'),
    'build',
    ...(reports ? ['--config', JSON.stringify(policy)] : []),
    ...process.argv.slice(2),
  ],
  { stdio: 'inherit' },
)
process.exit(status ?? 1)
