import { type RefObject, useLayoutEffect, useRef } from 'react'
import type { Area } from '../areas'
import { EASE, isStill, TIMES } from './motion'

/**
 * For something with a `data-area` and a position of its own. When its colour changes, it has the new one at once, and
 * a picture of how it was fades away over it.
 */
export function useColourFade<T extends HTMLElement>(colour: Area): RefObject<T | null> {
  const box = useRef<T>(null)
  const shown = useRef(colour)
  useLayoutEffect(() => {
    const before = shown.current
    shown.current = colour
    const node = box.current
    if (!node || before === colour || isStill()) return
    // One that is still fading is out of date.
    node.querySelector(':scope > [data-picture]')?.remove()
    const picture = node.cloneNode(true) as HTMLElement
    for (const part of [picture, ...picture.querySelectorAll<HTMLElement>('*')]) {
      if (part.dataset.area === colour) part.dataset.area = before
      // Nothing may find the picture in place of the real thing, and its radio buttons may not switch those off.
      for (const name of ['id', 'name', 'data-glide', 'data-glide-scope'])
        part.removeAttribute(name)
    }
    picture.dataset.picture = ''
    picture.inert = true
    picture.ariaHidden = 'true'
    Object.assign(picture.style, {
      position: 'absolute',
      inset: '0',
      margin: '0',
      pointerEvents: 'none',
      // Words that stay the same don't get bolder on the way.
      ...(isClear(node) && { background: 'var(--bg)' }),
    })
    node.append(picture)
    // What had come in before would come in again.
    for (const each of picture.getAnimations({ subtree: true })) each.cancel()
    const fading = picture.animate(
      { opacity: [1, 0] },
      { duration: TIMES.reward, easing: EASE.out, fill: 'forwards' },
    )
    fading.onfinish = () => picture.remove()
  }, [colour])
  return box
}

const isClear = (node: HTMLElement) => getComputedStyle(node).backgroundColor === 'rgba(0, 0, 0, 0)'
