import type { Page } from '@playwright/test'
import { expect, restart } from '../tasks/open'

export type ComputerOptions = {
  /** Windows' own settings let Goalwren show notifications. */
  allowed?: boolean
  /** What looking for a new version gives. `offline` until `computer.online()` is called. */
  update?: string | 'offline'
  /** Where the native part broke the last time. */
  panic?: object
}
type Kept = {
  id: number
  key: string
  title: string
  body: string
  at: number
  buttons: 'one' | 'several' | 'none'
}
type Computer = {
  reminders: Kept[]
  /** Every command the page gave, by name. */
  calls: string[]
  /** What the title bar was told last. */
  titleBar?: string | null
  tap: (action: string, key: string) => void
  allow: () => void
  online: (version: string) => void
}
declare global {
  interface Window {
    computer: Computer
  }
}

/**
 * Stands in for the native part of the Windows app: the same commands and answers as in `src-tauri/src`, and Windows'
 * memory of what was set. A reminder is shown once its time has come.
 */
export async function onWindows(page: Page, options: ComputerOptions = {}) {
  await page.addInitScript((given: ComputerOptions) => {
    const load = <T>(key: string, fallback: T): T =>
      JSON.parse(localStorage.getItem(`computer.${key}`) ?? 'null') ?? fallback
    const keep = (key: string, value: unknown) =>
      localStorage.setItem(`computer.${key}`, JSON.stringify(value))
    const callbacks: ((message: object) => void)[] = []
    let allowed = load('allowed', given.allowed ?? true)
    let update = given.update
    let page = -1
    let sent = 0
    const tell = (tap: object) => callbacks[page]?.({ index: sent++, message: tap })

    const computer: Computer = {
      reminders: load('reminders', []),
      calls: [],
      tap: (action, key) => tell({ action, key }),
      allow: () => {
        allowed = true
        keep('allowed', true)
      },
      online: (version) => {
        update = version
      },
    }
    const isIn = (marks: Kept[], one: Kept) =>
      marks.some(({ id, key }) => id === one.id && key === one.key)
    const marks = (isShown: boolean) =>
      computer.reminders
        .filter(({ at }) => at <= Date.now() === isShown)
        .map(({ id, key }) => ({ id, key }))

    const commands: Record<string, (given: never) => unknown> = {
      reminders_allowed: () => allowed,
      reminders_kept: () => ({ set: marks(false), shown: marks(true) }),
      reminders_change: ({ set, remove }: { set: Kept[]; remove: Kept[] }) => {
        computer.reminders = [...computer.reminders, ...set].filter((each) => !isIn(remove, each))
        keep('reminders', computer.reminders)
      },
      reminders_clear: () => {
        computer.reminders = []
        keep('reminders', [])
      },
      reminders_follow: (given: { page: string }) => {
        page = Number(given.page.replace('__CHANNEL__:', ''))
        const held = load<{ action: string; key: string } | null>('openedBy', null)
        keep('openedBy', null)
        if (held) setTimeout(() => tell(held))
      },
      reminders_settings: () => null,
      crash_take: () => {
        const panic = load('panic', given.panic ?? null)
        keep('panic', null)
        return panic
      },
      update_look: () => {
        if (update === 'offline') throw 'error sending request'
        return update ?? null
      },
      update_restart: () => {
        throw 'The installer could not start'
      },
      'plugin:window|set_theme': ({ value }: { value: string | null }) => {
        computer.titleBar = value
      },
    }
    Object.assign(window, {
      isTauri: true,
      computer,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main' } },
        transformCallback: (callback: (message: object) => void) => callbacks.push(callback) - 1,
        unregisterCallback: () => {},
        invoke: async (name: string, given: unknown) => {
          computer.calls.push(name)
          const command = commands[name]
          if (!command) throw `${name} not allowed`
          // Everything crosses as text.
          return command(JSON.parse(JSON.stringify(given ?? {})) as never)
        },
      },
    })
  }, options)
}

/** What is set from now on, such as "12-23 14:00 Call: It’s time." The time is in Lagos. */
export const planned = (page: Page) =>
  page.evaluate(() =>
    window.computer.reminders
      .filter(({ at }) => at > Date.now())
      .sort((a, b) => a.at - b.at)
      .map(({ at, title, body }) => {
        const local = new Date(at + 3_600_000).toISOString()
        return `${local.slice(5, 10)} ${local.slice(11, 16)} ${title}: ${body}`
      }),
  )
export const shown = (page: Page) =>
  page.evaluate(() =>
    window.computer.reminders.filter(({ at }) => at <= Date.now()).map(({ title }) => title),
  )

async function nextOf(page: Page, title: string): Promise<Kept> {
  const find = () =>
    page.evaluate(
      (title) =>
        window.computer.reminders
          .sort((a, b) => a.at - b.at)
          .find((each) => each.title === title && each.at > Date.now()) ?? null,
      title,
    )
  await expect.poll(find).not.toBeNull()
  return (await find()) as Kept
}

/** Moves on to just after a reminder has come. */
export async function wait(page: Page, title: string): Promise<Kept> {
  const reminder = await nextOf(page, title)
  await page.clock.setFixedTime(reminder.at + 60_000)
  return reminder
}

/** The app was closed. A click on the reminder opens it, and hands over what was clicked. */
export async function clickWhenItComes(
  page: Page,
  title: string,
  action: 'open' | 'done' | 'snooze' = 'open',
) {
  const { key } = await wait(page, title)
  await page.evaluate(
    (tap) => {
      // Windows takes away what was clicked.
      const left = window.computer.reminders.filter((each) => each.key !== tap.key)
      localStorage.setItem('computer.reminders', JSON.stringify(left))
      localStorage.setItem('computer.openedBy', JSON.stringify(tap))
    },
    { action, key },
  )
  await restart(page)
}
