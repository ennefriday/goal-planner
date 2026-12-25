import { createBlocks, DAYS, ease, hex } from './blocks.js'

const $ = (id) => document.getElementById(id)
const root = document.documentElement
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches
const safe = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt()};`)
const cap = (s) => s[0].toUpperCase() + s.slice(1)
const press = (list, on) => [...list].forEach((b, i) => b.setAttribute('aria-pressed', on(b, i)))

/* The theme: the viewer's switch wins over the device. Every picture of the app follows it. */
const dusk = matchMedia('(prefers-color-scheme:dark)')
const isNight = () => (root.dataset.theme ? root.dataset.theme === 'dark' : dusk.matches)
const pictures = (night) => {
  for (const img of document.querySelectorAll('[data-img]')) img.src = `img/${img.dataset.img}-${night ? 'dark' : 'light'}.webp`
}

/* The visitor's goal. Known ones have a plan, others get questions instead of guesses. */
const GOALS = {
  'run 10 km': ['health', ['Run 3 km without stopping', 'Run 5 km', 'Run 8 km'], 'Buy running shoes', 'Run, three times a week'],
  'pass my exam': ['education', ['Finish the mathematics syllabus', 'Sit 10 mock exams'], 'Past questions: algebra', 'Read for 20 minutes'],
  'save for a house': ['financial', ['Save the first tenth', 'Reach halfway'], 'Open a savings account', 'Write down what I spend'],
  'call home more': ['relationships', ['A month without a gap'], 'Ask Mum when she’s free', 'Call Mum'],
}
const OPEN = ['personal', ['What would halfway look like?'], 'What can you do this week?', 'What could you do every day?']
let wish = 'run 10 km', detail = 2
const plan = () => GOALS[wish.toLowerCase()] || OPEN

/* Colours for the blocks: solid, then the pale one */
const AREAS = {
  light: { health: ['#f4614e', '#fbdcd8'], education: ['#ffc93a', '#fdf0cf'], career: ['#1f4fd0', '#d3ddf5'], financial: ['#58ce97', '#d9f2e6'], relationships: ['#c2256e', '#f2d3e2'], spiritual: ['#4a2ea0', '#d9d3ea'], mental: ['#49b6e0', '#d6edf7'], personal: ['#0a6470', '#cfdfe1'], plain: '#dcdae4' },
  dark: { health: ['#f4614e', '#4d2626'], education: ['#ffc93a', '#504121'], career: ['#2c5ad3', '#1a2a5c'], financial: ['#58ce97', '#244239'], relationships: ['#c2256e', '#4a1935'], spiritual: ['#6a57a3', '#2a2148'], mental: ['#49b6e0', '#203c4c'], personal: ['#2c7d88', '#17323b'], plain: '#3d3a4a' },
}
const paint = (night) => Object.fromEntries(Object.entries(AREAS[night ? 'dark' : 'light']).map(([k, v]) => [k, Array.isArray(v) ? v.map(hex) : hex(v)]))

/* The picture: a sun over hills. From the side it is only blocks. */
function areaAt(x, y, n, m) {
  const u = x / n, v = y / m, d = Math.hypot(x - 0.68 * n + 0.5, y - 0.36 * m + 0.5)
  if (v > 0.86 + 0.05 * Math.sin(u * 4 + 4)) return 'spiritual'
  if (v > 0.74 + 0.06 * Math.sin(u * 7 + 2)) return 'personal'
  if (v > 0.6 + 0.08 * Math.sin(u * 5 + 0.5)) return 'financial'
  if (d < 2.7) return 'education'
  if (d < 4.1) return 'health'
  if (v > 0.5) return 'relationships'
  return v < 0.24 ? 'career' : 'mental'
}
const missed = new Set()
for (let s = 7; missed.size < 31; s += 17) {
  s = (s * 7919 + 13) % DAYS
  while (missed.has(s)) s = (s + 1) % DAYS
  missed.add(s)
}

const now = new Date(), START = 226
const blocks = createBlocks($('sky'), { colours: paint(isNight()), areaAt, calm, small: innerWidth < 860 })
let front = START
const inField = (i) => i < front
if (blocks) {
  blocks.set({ filled: inField, today: (now.getDay() + 6) % 7, night: isNight() })
  if (!calm && matchMedia('(hover:hover)').matches) {
    addEventListener('pointermove', (e) => blocks.point(e.clientX, e.clientY), { passive: true })
    root.addEventListener('pointerleave', () => blocks.point(null))
  }
} else root.classList.add('flat')

/* 1. The goal */
$('picks').innerHTML = Object.keys(GOALS).map((k) => `<button type="button" data-a="${GOALS[k][0]}">${k}</button>`).join('')
$('picks').onclick = (e) => {
  const b = e.target.closest('button')
  if (!b) return
  $('wish').value = b.textContent
  choose(b.textContent)
}
$('wish').oninput = (e) => choose(e.target.value.trim() || 'run 10 km')
const wait = (ms) => new Promise((done) => setTimeout(done, ms))
$('ask').querySelector('form').onsubmit = async (e) => {
  e.preventDefault()
  $('wish').blur()
  const from = performance.now()
  const run = (t) => {
    front = calm ? DAYS : START + (DAYS - START) * Math.min(1, (t - from) / 900)
    blocks?.set({})
    if (front < DAYS) requestAnimationFrame(run)
  }
  requestAnimationFrame(run)
  await wait(calm ? 0 : 1500)
  scrollTo({ top: ($('one').offsetHeight - innerHeight) * 0.8, behavior: calm ? 'auto' : 'smooth' })
}

/* 2. The week. 365 days from today hold today's weekday once more than the others. */
const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], weekday = now.toLocaleDateString('en', { weekday: 'long' })
$('there').textContent = `There’s ${weekday}.`
$('count').textContent = `The next 365 days have 53 ${weekday}s. The first one is today.`
$('names').innerHTML = names.map((n, i) => `<span${i === (now.getDay() + 6) % 7 ? ' class="now"' : ''}>${n}</span>`).join('')
if (blocks) blocks.onDraw = () => {
  const { scene, week } = blocks.state
  $('names').style.opacity = scene === 'field' ? ease((week - 0.82) / 0.18) : 0
  if (scene === 'field' && week > 0.7) [...$('names').children].forEach((n, i) => { const [x, y] = blocks.towers[i]; n.style.transform = `translate(${x}px,${y + 14}px) translateX(-50%)` })
}

/* 3. The day: picture, time, colour, words, notification */
const FRAMES = [
  ['p-day-0', '0600', 'personal', 0, ['Wake up', 'It’s time.']],
  ['p-day-1', '0602', 'personal', 1],
  ['p-day-2', '0615', 'health', 1],
  ['p-day-3', '0750', 'education', 2],
  ['p-day-4', '1206', 'spiritual', 3],
  ['p-day-4', '1815', 'health', 4, ['Run', 'Still open today.']],
  ['p-day-5', '1840', 'health', 4],
  ['p-day-6', '1920', 'relationships', 5],
  ['p-day-7', '2034', 'financial', 5],
  ['p-evening', '2045', 'financial', 5],
]
const SAY = [
  ['It starts pale.', 'Your day is waiting, each thing at the time you picked. Goalwren tells you when.'],
  ['One tap fills it in.', 'Wake up, done. Drink water, done.'],
  ['Every part of life has a colour.', 'Yellow is Education and coral is Health. You can add areas of your own.'],
  ['No signal? Tick it anyway.', 'It’s saved on your phone first, and catches up when you’re online.'],
  ['Forgot? It asks again.', 'Up to twice, until you do it or snooze it.'],
  ['By evening it’s full of colour.', 'One tap for how the day went, one win, and one thing to do better tomorrow.'],
]
const shots = [...new Set(FRAMES.map(([f]) => f))]
$('frames').innerHTML = shots.map((f, i) => `<img data-img="${f}" alt="${i ? '' : 'Today in the Goalwren app: a tile for each habit, which fills with colour when it is done'}">`).join('')
$('say').firstElementChild.innerHTML = SAY.map(([h, p]) => `<li><h3>${h}</h3><p>${p}</p></li>`).join('')
const column = () => `<b><i>${Array.from({ length: 10 }, (_, d) => `<u>${d}</u>`).join('')}</i></b>`
$('clock').innerHTML = `<span>${column()}${column()}</span><span>${column()}${column()}</span>`
let frame = -1
function show(next) {
  if (next === frame) return
  frame = next
  const [shot, time, area, say, ring] = FRAMES[frame]
  // Every picture up to this one stays, so a new tile fades in over the old and nothing blinks.
  ;[...$('frames').children].forEach((img, i) => img.classList.toggle('on', i <= shots.indexOf(shot)))
  ;[...$('clock').querySelectorAll('i')].forEach((d, i) => { d.style.transform = `translateY(-${time[i]}em)` })
  $('clock').dataset.a = area
  ;[...$('say').querySelectorAll('li')].forEach((li, i) => li.classList.toggle('on', i === say))
  $('ring').classList.toggle('on', !!ring)
  if (ring) [$('ring').querySelector('b').textContent, $('ring').querySelector('q').textContent] = ring
}

/* 4. The plan */
$('seg').innerHTML = ['One habit', 'Add a task', 'Add milestones'].map((t) => `<button>${t}</button>`).join('')
$('seg').onclick = (e) => {
  const at = [...$('seg').children].indexOf(e.target.closest('button'))
  if (at >= 0) { detail = at; path(true) }
}
function path(moves) {
  const [area, stops, task, habit] = plan()
  const list = [['Habit', habit]]
  if (detail > 0) list.push(['Task', task])
  if (detail > 1) for (const s of stops) list.push(['Milestone', s])
  list.push(['Goal', cap(wish)])
  $('plan').dataset.a = area
  $('path').innerHTML = list.map(([kind, name], i) => `<li class="${moves ? 'new' : ''}" style="--i:${i}"><div><span>${kind}</span><b>${safe(name)}</b></div></li>`).join('')
  press($('seg').children, (_, i) => i === detail)
}

/* 5. A missed day */
const gone = new Set([18])
$('bars').innerHTML = Array.from({ length: 30 }, (_, i) => `<button aria-label="Day ${i + 1} missed"></button>`).join('')
$('bars').onclick = (e) => {
  const day = [...$('bars').children].indexOf(e.target.closest('button')) + 1
  if (!day) return
  gone.has(day) ? gone.delete(day) : gone.add(day)
  streaks()
}
function streaks() {
  let run = 0, best = 0
  ;[...$('bars').children].forEach((b, i) => {
    const day = i + 1
    run = gone.has(day) ? 0 : run + 1
    best = Math.max(best, run)
    b.style.setProperty('--h', gone.has(day) ? 4 : Math.max(4, (run / 30) * 93))
    b.classList.toggle('no', gone.has(day))
    b.setAttribute('aria-pressed', gone.has(day))
    b.dataset.run = run && (day === 30 || gone.has(day + 1)) ? run : ''
  })
  $('sum').innerHTML = [[run, 'day streak now'], [best, 'best streak'], [30 - gone.size, 'of 30 days done']].map(([n, t]) => `<div><dt>${t}</dt><dd>${n}</dd></div>`).join('')
}
streaks()

/* 6. More screens */
$('rail').innerHTML = [
  ['p-goal', 'How far, and why', 'A goal shows its number and how it was worked out.'],
  ['p-year', 'A year on one screen', 'Every day of a habit. The gaps show, and so does everything else.'],
  ['p-habit', 'A streak you can check', 'Change today and the two days before. Older days are locked.'],
  ['p-goals', 'Several goals at once', 'Count steps, count money, or set the number by hand.'],
  ['p-calendar', 'The month ahead', 'Drag a task to another day when plans change.'],
].map(([img, h, p]) => `<li><div class="phone"><div class="glass"><img data-img="${img}" loading="lazy" alt="${h}"></div></div><h3>${h}</h3><p>${p}</p></li>`).join('')
const rail = $('rail')
const move = (by) => rail.scrollBy({ left: by * (rail.children[1].offsetLeft - rail.children[0].offsetLeft), behavior: calm ? 'auto' : 'smooth' })
$('prev').onclick = () => move(-1)
$('next').onclick = () => move(1)
rail.onkeydown = (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by) { e.preventDefault(); move(by) } }
const ends = () => { $('prev').disabled = rail.scrollLeft < 8; $('next').disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 8 }
rail.addEventListener('scroll', ends, { passive: true })

/* 7. The journal: a tile on every word */
const HUES = ['health', 'education', 'relationships', 'financial', 'spiritual', 'personal', 'career']
$('entry').innerHTML = 'Nearly skipped the run. Went anyway, slowly. Tomorrow I’ll put my shoes by the door.'.split(' ').map((w, i) => `<span data-a="${HUES[(i * 5 + (i >> 2)) % 7]}" style="--i:${i}">${w}</span>`).join(' ')
$('lock').onclick = () => {
  const open = $('entry').classList.toggle('open')
  $('entry').setAttribute('aria-hidden', !open)
  $('lock').setAttribute('aria-pressed', open)
  $('lock').textContent = open ? 'Lock it again' : 'Unlock this entry'
}

/* 8. The computer */
const find = (on = !$('win').classList.contains('find')) => { $('win').classList.toggle('find', on); $('find').setAttribute('aria-pressed', on); $('find').querySelector('span').textContent = on ? 'Close it' : 'Try the search' }
$('find').onclick = () => find()

/* 10. How to get it. Links to the files go here at launch. */
const GET = {
  Android: [['Download the app from this page', 'Open the file and allow the install', 'Sign up and add your first habit'], 'For Android phones. The Play Store comes later.'],
  Windows: [['Download the installer from this page', 'Open it and follow the steps', 'Sign in. Your goals are already there'], 'For Windows computers.'],
  iPhone: [['Open Goalwren in Safari', 'Tap Share, then Add to Home Screen', 'Open it from there and allow notifications'], 'On an iPhone, reminders need the home screen app and an internet connection.'],
}
const get = (k) => {
  press($('dev').children, (b) => b.textContent === k)
  $('how').innerHTML = GET[k][0].map((t, i) => `<li data-a="${['health', 'education', 'financial'][i]}" style="--i:${i}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.8 9.600 18 19.500 6.500"/></svg><span>${t}</span></li>`).join('')
  $('note').textContent = GET[k][1]
}
$('dev').innerHTML = Object.keys(GET).map((k) => `<button>${k}</button>`).join('')
$('dev').onclick = (e) => { const b = e.target.closest('button'); if (b) get(b.textContent) }
get(/iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : /Windows/.test(navigator.userAgent) ? 'Windows' : 'Android')

$('qa').innerHTML = [
  ['Does it work without internet?', 'Yes, after you sign in the first time. Everything you tick, write or plan is saved on your device and syncs later.'],
  ['Do I need a goal to start?', 'No. Start with one habit, and add a goal later or never.'],
  ['Can anyone read my journal?', 'Other users can’t, and the lock keeps it closed on your device. It isn’t end-to-end encrypted, which is why you can get it back if you forget your password.'],
  ['What happens if I delete a goal?', 'It waits in the trash for 30 days. Its tasks and habits stay, with their history.'],
].map(([q, a]) => `<details><summary>${q}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></summary><p>${a}</p></details>`).join('')

/* The end. The name stands in 41 by 9 tiles without the four corners: 365. Each letter has a colour. */
const LETTERS = [
  ['health', '01111 10000 10000 10011 10001 10001 01110'],
  ['education', '0000 0000 0110 1001 1001 1001 0110'],
  ['financial', '0000 0000 0111 1001 1001 1001 0111'],
  ['career', '1 1 1 1 1 1 1'],
  ['relationships', '00000 00000 10001 10001 10101 10101 01010'],
  ['education', '000 000 101 110 100 100 100'],
  ['personal', '0000 0000 0110 1001 1111 1000 0111'],
  ['health', '0000 0000 1110 1001 1001 1001 1001'],
]
const COLUMNS = 41, ROWS = 9
const letterAt = {}
let from = 2
for (const [area, rows] of LETTERS) {
  const lines = rows.split(' ')
  lines.forEach((line, r) => [...line].forEach((dot, c) => { if (dot === '1') letterAt[`${from + c} ${r + 1}`] = area }))
  from += lines[0].length + 1
}
const SKIES = ['mental', 'financial', 'education', 'health', 'relationships', 'spiritual', 'personal', 'career']
$('name').innerHTML = Array.from({ length: COLUMNS * ROWS }, (_, i) => {
  const c = i % COLUMNS, r = Math.floor(i / COLUMNS), area = letterAt[`${c} ${r}`]
  const corner = (c === 0 || c === COLUMNS - 1) && (r === 0 || r === ROWS - 1)
  return `<i class="${corner ? 'gap' : area ? 'ink' : ''}" data-a="${area || SKIES[(c * 3 + r * 5 + (c * r) % 7) % 8]}" style="--c:${c};--r:${r}"></i>`
}).join('')
new IntersectionObserver(([e]) => $('name').classList.toggle('go-in', e.isIntersecting), { threshold: 0.35 }).observe($('name'))
// A pointer or a finger colours what it passes, and that fades again.
$('name').onpointermove = $('name').onpointerdown = (e) => {
  const tile = document.elementFromPoint(e.clientX, e.clientY)
  if (tile?.parentElement !== $('name') || tile.classList.contains('on')) return
  tile.classList.add('on')
  setTimeout(() => tile.classList.remove('on'), 500)
}
$('for').onclick = (e) => { const a = e.target.closest('a'); if (a) get(a.textContent) }

/* The visitor's words travel through the page */
function choose(words) {
  wish = words
  const [area] = plan()
  $('one').dataset.a = area
  press($('picks').children, (b) => b.textContent === $('wish').value.trim().toLowerCase())
  blocks?.set({ area })
  path()
}

/* Scrolling */
const part = (section) => { const r = section.getBoundingClientRect(); return { at: Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))), top: r.top, bottom: r.bottom } }
function scrolled() {
  const one = part($('one')), day = part($('day')), year = part($('year'))
  const week = Math.min(1, Math.max(0, (one.at - 0.12) / 0.55))
  $('ask').inert = week > 0.12
  $('week').inert = week < 0.72
  show(Math.min(FRAMES.length - 1, Math.floor(day.at * FRAMES.length)))
  $('near').inert = year.at > 0.3
  $('far').inert = year.at < 0.74
  const inYear = year.top < innerHeight && year.bottom > 0, on = one.bottom > 0 || inYear
  if (!blocks) return
  if (inYear) {
    const count = Math.min(DAYS, Math.round(120 + year.at * 330))
    blocks.set({ on, scene: 'year', year: Math.min(1, year.at / 0.78), filled: (i) => i < count && !missed.has(i) })
  } else blocks.set({ on, scene: 'field', week, filled: inField })
  if (one.at === 0 && front >= DAYS) front = START
}
let queued = false
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; scrolled() }) } }
addEventListener('scroll', queue, { passive: true })
let size = innerWidth
addEventListener('resize', () => {
  // On a phone the height changes as the address bar goes. That is no reason to start again.
  if (innerWidth !== size || innerWidth > 860) { size = innerWidth; blocks?.resize() }
  clear()
  ends()
  queue()
})
const clear = () => blocks?.set({ clear: $('ask').querySelector('.acts').getBoundingClientRect().bottom - $('ask').getBoundingClientRect().top })
const themed = () => { const night = isNight(); pictures(night); blocks?.colours(paint(night)); blocks?.set({ night }) }
new MutationObserver(themed).observe(root, { attributes: true, attributeFilter: ['data-theme'] })
dusk.addEventListener('change', themed)

themed()
clear()
document.fonts?.ready.then(clear)
ends()
const hot = window.claude?.hot
hot?.snapshot?.(() => ({ words: $('wish').value, detail }))
const start = (d) => {
  if (Number.isInteger(d?.detail)) detail = d.detail
  if (d?.words) $('wish').value = d.words
  choose(d?.words?.trim() || 'run 10 km')
  scrolled()
}
hot?.ready ? hot.ready(start) : start({})
