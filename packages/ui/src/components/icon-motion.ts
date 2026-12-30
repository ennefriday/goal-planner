import { EASE, isStill, TIMES } from './motion'

const nudge = (translate: string): Keyframe[] => [
  { translate: '0' },
  { translate, offset: 0.4 },
  { translate: '0' },
]
const TURN: Keyframe[] = [{ rotate: '-90deg' }, { rotate: '0deg' }]
const POP: Keyframe[] = [{ scale: 0.7 }, { scale: 1.12, offset: 0.55 }, { scale: 1 }]
const SWING: Keyframe[] = [
  { rotate: '0deg' },
  { rotate: '-16deg', offset: 0.3 },
  { rotate: '9deg', offset: 0.65 },
  { rotate: '0deg' },
]

/** What an icon does when its button is used, by the name Lucide gives it. The menu has its own (nav-icon.css). */
const MOTIONS: Record<string, Keyframe[]> = {
  plus: TURN,
  x: TURN,
  search: SWING,
  pencil: SWING,
  'trash-2': SWING,
  'circle-question-mark': SWING,
  'notebook-pen': SWING,
  'arrow-left': nudge('-4px 0'),
  'arrow-right': nudge('4px 0'),
  'arrow-up': nudge('0 -4px'),
  'arrow-down': nudge('0 4px'),
  'chevron-left': nudge('-4px 0'),
  'chevron-right': nudge('4px 0'),
  archive: POP,
  'arrow-down-up': POP,
  bell: SWING,
  check: POP,
  download: nudge('0 4px'),
  ellipsis: POP,
  eye: POP,
  'eye-off': POP,
  'layout-grid': POP,
  palette: SWING,
  pause: POP,
  play: POP,
  'rows-3': POP,
  star: POP,
}
/** The three handles of the filter icon, by their place in Lucide's drawing. They slide apart and back. */
const HANDLES: [number, string][] = [
  [2, '-3px 0'],
  [3, '-3px 0'],
  [7, '3px 0'],
]

function play(icon: SVGElement) {
  const timing = { duration: TIMES.icon, easing: EASE.out }
  const name = [...icon.classList].find((each) => each.startsWith('lucide-'))?.slice(7) ?? ''
  if (name === 'sliders-horizontal') {
    for (const [place, to] of HANDLES) icon.children[place]?.animate(nudge(to), timing)
  } else if (Object.hasOwn(MOTIONS, name)) {
    icon.animate(MOTIONS[name] ?? null, timing)
  }
}

function respond({ target }: Event, selector: string) {
  const control = target instanceof Element ? target.closest(selector) : null
  if (!control || control.ariaDisabled === 'true' || isStill()) return
  // By then a button that changes its icon shows the new one.
  requestAnimationFrame(() => {
    for (const icon of control.querySelectorAll('svg')) if (!icon.closest('.nav-icon')) play(icon)
  })
}

/** Lets the icons of every button and link answer when they are used. Call it once, at the start of the app. */
export function startIconMotion() {
  // On the way in: on the way out, the icon that was tapped may have been replaced already.
  const early = { capture: true, passive: true }
  addEventListener('click', (event) => respond(event, 'button'), early)
  // A link leaves the screen with its icon, so it moves while it is pressed.
  addEventListener('pointerdown', (event) => respond(event, 'a'), early)
}
