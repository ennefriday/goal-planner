import { startContact } from './contact'
import { startDay } from './day'
import { all } from './dom'
import { startGet } from './get'
import { startGoal } from './goal'
import { startMiss } from './miss'
import { startPlan } from './plan'
import { startRail } from './rail'
import { startBlocks, startWords } from './story'
import { startJournal, startSearch } from './switches'
import { startTheme } from './theme'
import { startTiles } from './tiles'
import { startWeek } from './week'

const PARTS = [
  startWords,
  startWeek,
  startDay,
  startPlan,
  startGoal,
  startMiss,
  startRail,
  startJournal,
  startSearch,
  startGet,
  startTiles,
  startContact,
]

/** Lets the browser draw and answer between two parts, so that even a slow phone never stands still. */
const breathe = () => new Promise((done) => setTimeout(done))

/** All of the page at once is too much for a slow phone, so it opened with the top only: `top-first` in base.css. */
async function layOutTheRest() {
  for (const part of all('.over, footer')) {
    part.style.contentVisibility = 'visible'
    await breathe()
  }
}

startTheme()
await layOutTheRest()
for (const start of PARTS) {
  start()
  await breathe()
}

// First the words, in their own letters. Then the blocks.
await document.fonts.ready
await new Promise((done) =>
  'requestIdleCallback' in window
    ? requestIdleCallback(done, { timeout: 1500 })
    : setTimeout(done, 200),
)
await startBlocks()
