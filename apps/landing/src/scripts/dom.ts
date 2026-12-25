/** An element of the page by its id. It is an error in the page when it isn't there. */
export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id)
  if (!element) throw new Error(`#${id} is missing`)
  return element as T
}

export const all = <T extends HTMLElement>(
  selector: string,
  inside: ParentNode = document,
): T[] => [...inside.querySelectorAll<T>(selector)]

/** The button in a group that was pressed. */
export const pressed = (event: Event): HTMLButtonElement | null =>
  event.target instanceof Element ? event.target.closest('button') : null

/** Marks the one button of a group that is on. */
export function choose<T extends HTMLElement>(buttons: Iterable<T>, isOn: (button: T) => boolean) {
  for (const button of buttons) button.setAttribute('aria-pressed', String(isOn(button)))
}

/** The visitor asked their device for less movement. */
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
