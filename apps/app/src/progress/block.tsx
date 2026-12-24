import type { Data } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import { cx, ErrorState, IconButton } from '@goalwren/ui/components'
import { CircleQuestionMark } from 'lucide-react'
import {
  type DependencyList,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { useKept } from '../kept'

type BlockProps = {
  title: string
  /** One line under the title. */
  line?: ReactNode
  /** One plain sentence that says how its numbers are counted. */
  counted?: string
  ref?: RefObject<HTMLElement | null>
  children: ReactNode
}

/** One part of Progress under its own heading. */
export function Block({ title, line, counted, ref, children }: BlockProps) {
  const id = useId()
  const [explained, setExplained] = useState(false)
  return (
    <section ref={ref} aria-labelledby={id} className="flex min-w-0 flex-col gap-4">
      <div>
        <div className={cx('flex items-center justify-between gap-2', counted && 'min-h-11')}>
          <h2 id={id} className="min-w-0 break-words font-bold text-title">
            {title}
          </h2>
          {counted && (
            <div className="-mr-2.5 shrink-0 [&_svg]:size-5 [&_svg]:text-muted">
              <IconButton
                icon={CircleQuestionMark}
                label="How is this counted?"
                aria-describedby={id}
                aria-expanded={explained}
                aria-controls={`${id}-counted`}
                onClick={() => setExplained(!explained)}
              />
            </div>
          )}
        </div>
        {counted && (
          <p
            id={`${id}-counted`}
            hidden={!explained}
            className="max-w-[65ch] animate-unfold pb-2 text-label text-muted"
          >
            {counted}
          </p>
        )}
        {line && <p className="text-muted">{line}</p>}
      </div>
      {children}
    </section>
  )
}

type LiveBlockProps<T> = Pick<BlockProps, 'title' | 'counted'> & {
  /** What it shows. It is read once the block comes near the screen, and again whenever it changes. */
  read: (data: Data) => Promise<T>
  /** The values that `read` uses, as in `useEffect`. */
  deps: DependencyList
  /** About how tall it will be, in rem. What is further down then waits for its turn, and doesn't jump. */
  height: number
  /** One line under the title. */
  line?: (value: T) => ReactNode
  /** One line that says what fills the block, while there is nothing in it. */
  empty: (value: T) => string | false
  /**
   * Draws only what is in the value. The last one stays while another week is being read, so the block and the switch
   * above can be about different times for a moment.
   */
  children: (value: T) => ReactNode
}

/** A block that works out its own numbers, and only once it is about to be seen. */
export function LiveBlock<T>(props: LiveBlockProps<T>) {
  const ref = useRef<HTMLElement>(null)
  const near = useNear(ref)
  if (near) return <Reading {...props} />
  return (
    <Block title={props.title} counted={props.counted} ref={ref}>
      <Waiting height={props.height} />
    </Block>
  )
}

function Reading<T>({
  title,
  counted,
  read,
  deps,
  height,
  line,
  empty,
  children,
}: LiveBlockProps<T>) {
  const [tries, setTries] = useState(0)
  const { value: latest, error } = useLive(read, [...deps, tries])
  const value = useKept(latest)
  if (error) {
    return (
      <Block title={title}>
        <ErrorState title="This couldn’t open" onRetry={() => setTries(tries + 1)}>
          Nothing is lost. Everything is still on this device.
        </ErrorState>
      </Block>
    )
  }
  const nothing = value !== undefined && empty(value)
  return (
    <Block
      title={title}
      counted={nothing ? undefined : counted}
      line={value !== undefined && !nothing && line?.(value)}
    >
      {value === undefined ? (
        <Waiting height={height} />
      ) : nothing ? (
        <p className="text-muted">{nothing}</p>
      ) : (
        children(value)
      )}
    </Block>
  )
}

/** A pale block for what is on its way. */
const Waiting = ({ height }: { height: number }) => (
  <div
    aria-hidden
    className="animate-wait rounded-lg bg-surface"
    style={{ height: `${height}rem` }}
  />
)

/** True from the moment something is a quarter of a screen away. */
function useNear(ref: RefObject<HTMLElement | null>): boolean {
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (!ref.current) return
    const watcher = new IntersectionObserver(
      (seen) => {
        if (seen.some(({ isIntersecting }) => isIntersecting)) setNear(true)
      },
      { rootMargin: '25% 0px' },
    )
    watcher.observe(ref.current)
    return () => watcher.disconnect()
  }, [ref])
  return near
}
