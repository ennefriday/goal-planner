import { Component, createContext, createRef, type ReactNode } from 'react'
import { cx } from './cx'
import { EASE, isStill, TIMES } from './motion'
import { followFinger, pauseUnderFinger } from './under-finger'

type GlideProps = {
  /** What is in the list, in order. Things move when this changes, and only then. */
  by: string
  /** Something else moves the list just now, such as a finger. */
  held?: boolean
  className?: string
  children: ReactNode
}

/** An item is known by its name, so it can also glide from one list to another. */
type Places = { root: DOMRect; items: Map<string, { node: HTMLElement; box: DOMRect }> }

/** More new or gone items than this is another list, not a change to this one. */
const A_FEW = 3

const Around = createContext<Glide | null>(null)

const running = new WeakMap<Element, Animation>()

/**
 * Items inside with a `data-glide` name glide to their new places, new ones slide in, and what is gone fades while the
 * gap closes. With `data-glide-scope` on something around it, all of that takes part. The page itself changes at once:
 * only a picture of it moves, with transforms, so nothing waits for it.
 */
export class Glide extends Component<GlideProps> {
  static override contextType = Around
  declare context: Glide | null
  private box = createRef<HTMLDivElement>()
  /** What `by` was when the page last changed. */
  private shown = this.props.by

  override componentDidMount() {
    followFinger()
  }

  override getSnapshotBeforeUpdate(last: GlideProps): Places | null {
    if (last.by === this.props.by || this.props.held || isStill()) return null
    if (this.context?.isMoving()) return null
    return this.look()
  }

  override componentDidUpdate(last: GlideProps, _state: unknown, before: Places | null) {
    if (this.props.held && !last.held) {
      for (const { node } of this.look()?.items.values() ?? []) running.get(node)?.finish()
    }
    this.shown = this.props.by
    if (before) this.move(before)
  }

  /** Everything inside moves together with this one, so a list inside has nothing left to do. */
  private isMoving(): boolean {
    return this.shown !== this.props.by && !this.props.held
  }

  private root() {
    return this.box.current?.closest<HTMLElement>('[data-glide-scope]') ?? this.box.current
  }

  private look(): Places | null {
    const root = this.root()
    if (!root) return null
    const items = Array.from(
      root.querySelectorAll<HTMLElement>('[data-glide]'),
      (node) => [node.dataset.glide ?? '', { node, box: node.getBoundingClientRect() }] as const,
    )
    return { root: root.getBoundingClientRect(), items: new Map(items) }
  }

  private move({ root: rootBefore, items: before }: Places) {
    const root = this.root()
    // Where things are now, without the movement that was still going on.
    for (const node of root?.querySelectorAll('[data-glide]') ?? []) running.get(node)?.cancel()
    const look = this.look()
    if (!root || !look) return
    const after = look.items

    // What went or came together with the thing it sits in is part of that.
    const gone = [...before].filter(
      ([name, { node }]) => !after.has(name) && !node.parentElement && !elsewhere(name),
    )
    const fresh = [...after].filter(([name, { node }]) => {
      const outer = nameAround(node)
      return !before.has(name) && (!outer || before.has(outer))
    })
    const shift = (name: string | undefined) => {
      const [old, now] = [before.get(name ?? '')?.box, after.get(name ?? '')?.box]
      if (!old || !now) return { x: 0, y: 0 }
      const [x, y] = [old.left - now.left, old.top - now.top]
      // It kept its place, and all of the list moved, as in a sheet that gets smaller.
      const still =
        Math.abs(x - rootBefore.left + look.root.left) < 1 &&
        Math.abs(y - rootBefore.top + look.root.top) < 1
      return still ? { x: 0, y: 0 } : { x, y }
    }

    const seen = [...after].filter(
      ([name, { box }]) => inView(box) || inView(before.get(name)?.box),
    )
    const leaving = gone.length <= A_FEW ? gone.filter(([, { box }]) => inView(box)) : []
    const entering = fresh.length <= A_FEW ? fresh.filter(([, { box }]) => inView(box)) : []
    // Something changed out of sight. The browser may keep the page still by itself, and a glide would undo that.
    const shifts = new Set(seen.map(([name]) => JSON.stringify(shift(name))))
    if (gone.length + entering.length === 0 && shifts.size < 2) return

    for (const [, { node, box }] of leaving) fade(node, box, look.root, root)
    for (const [name, { node }] of seen) {
      if (!before.has(name)) continue
      const own = shift(name)
      // What it sits in glides too, and takes it along.
      const outer = shift(nameAround(node))
      const [x, y] = [own.x - outer.x, own.y - outer.y]
      if (Math.abs(x) + Math.abs(y) < 1) continue
      play(node, [{ translate: `${x}px ${y}px` }, { translate: '0px 0px' }])
    }
    for (const [, { node }] of entering) {
      play(node, [
        { opacity: 0, translate: '0px 12px' },
        { opacity: 1, translate: '0px 0px' },
      ])
    }
  }

  override render() {
    const { className, children } = this.props
    return (
      <div ref={this.box} className={cx('relative', className)}>
        <Around value={this}>{children}</Around>
      </div>
    )
  }
}

const nameAround = (node: HTMLElement) =>
  node.parentElement?.closest<HTMLElement>('[data-glide]')?.dataset.glide

const inView = (box: DOMRect | undefined) =>
  box !== undefined && box.height > 0 && box.bottom > 0 && box.top < innerHeight

/** Did it move to a place outside this part of the page? */
const elsewhere = (name: string) =>
  document.querySelector(`[data-glide="${CSS.escape(name)}"]`) !== null

function play(node: Element, frames: Keyframe[]) {
  running.get(node)?.cancel()
  const movement = node.animate(frames, { duration: TIMES.sheet, easing: EASE.out })
  running.set(node, movement)
  pauseUnderFinger(movement)
}

/** React has let go of it. It goes back on the page as a picture, where it was, and fades. */
function fade(node: HTMLElement, box: DOMRect, around: DOMRect, root: HTMLElement) {
  if (node.isConnected) return
  for (const part of [node, ...node.querySelectorAll('[data-glide]')]) {
    part.removeAttribute('data-glide')
  }
  node.inert = true
  node.ariaHidden = 'true'
  Object.assign(node.style, {
    position: 'absolute',
    top: `${box.top - around.top}px`,
    left: `${box.left - around.left}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    margin: '0',
    listStyle: 'none',
    pointerEvents: 'none',
  })
  root.prepend(node)
  const fading = node.animate(
    { opacity: 0 },
    { duration: TIMES.tick, easing: EASE.out, fill: 'forwards' },
  )
  fading.onfinish = () => node.remove()
}
