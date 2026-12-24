import type { Page } from '@playwright/test'

declare global {
  interface Window {
    moved: string[]
    shifts: number
  }
}

/**
 * Notes everything that moves: "glide One" and "fade One" for rows and groups, "icon lucide-plus" for icons, and the names of
 * animations from the style sheets. Also every jump of the page. With `slow`, movement by script takes that much longer.
 */
export async function watchMovement(page: Page, slow = 1) {
  await page.addInitScript((slow) => {
    window.moved = []
    window.shifts = 0
    const animate = Element.prototype.animate
    Element.prototype.animate = function (frames, options) {
      const all = Array.isArray(frames) ? frames : [frames ?? {}]
      const properties = new Set(all.flatMap((frame) => Object.keys(frame)))
      for (const name of properties) {
        const cheap = ['translate', 'rotate', 'scale', 'opacity', 'offset'].includes(name)
        if (!cheap) window.moved.push(`wrong ${name}`)
      }
      const icon = this.closest('svg')
        ?.getAttribute('class')
        ?.match(/lucide-[\w-]+/)?.[0]
      const heading = this.querySelector('h2')?.firstChild?.textContent
      const words = heading ?? this.querySelector('input')?.ariaLabel ?? this.textContent
      const kind = properties.has('translate') ? 'glide' : 'fade'
      window.moved.push(icon ? `icon ${icon}` : `${kind} ${words}`)
      const timing = typeof options === 'object' ? options : { duration: options }
      return animate.call(this, frames, { ...timing, duration: Number(timing.duration) * slow })
    }
    addEventListener('animationstart', ({ animationName }) => window.moved.push(animationName))
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        window.shifts += (entry as never as { value: number }).value
    }).observe({ type: 'layout-shift' })
  }, slow)
}

/** What moved since the last look. */
export const moved = (page: Page) => page.evaluate(() => window.moved.splice(0))
/** How much the page jumped since the last look. */
export const jumped = (page: Page) =>
  page.evaluate(() => {
    const { shifts } = window
    window.shifts = 0
    return shifts
  })
