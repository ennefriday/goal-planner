import { Check } from 'lucide-react'
import { useId } from 'react'
import { THEMES, useTheme } from '../theme'
import { THEME_LABELS } from './words'

const TILES = [
  { area: 'health', done: true },
  { area: null, done: false },
  { area: null, done: false },
  { area: 'education', done: true },
]

/** Today, very small, in one theme's own colours. */
const Preview = ({ theme }: { theme: 'light' | 'dark' }) => (
  <span data-preview={theme} className="flex flex-col gap-1.5 bg-bg p-2">
    <span className="h-2 w-2/5 rounded-full bg-ink" />
    <span className="grid grid-cols-2 gap-1">
      {TILES.map(({ area, done }, index) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed picture
          key={index}
          data-area={area ?? undefined}
          className={
            done ? 'flex h-7 justify-end rounded-sm bg-area p-1' : 'h-7 rounded-sm bg-surface'
          }
        >
          {done && <Check className="size-3 text-on-area" strokeWidth={4} />}
        </span>
      ))}
    </span>
    <span className="flex justify-around border-line border-t pt-1.5">
      <span className="size-1.5 rounded-full bg-ink" />
      <span className="size-1.5 rounded-full bg-muted" />
      <span className="size-1.5 rounded-full bg-muted" />
    </span>
  </span>
)

/** Each choice with a picture of the app as it would look. A tap applies it at once. */
export function Look() {
  const { theme, setTheme } = useTheme()
  const name = useId()
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Theme</legend>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(5.25rem,1fr))] gap-3">
        {THEMES.map((choice) => (
          <label
            key={choice}
            className="pressable focus-ring-within group relative flex flex-col items-center gap-2 rounded-md"
          >
            <input
              type="radio"
              name={name}
              value={choice}
              checked={theme === choice}
              onChange={() => setTheme(choice)}
              className="absolute inset-0 z-1 size-full cursor-pointer appearance-none rounded-md outline-none"
            />
            <span aria-hidden className="relative w-full max-w-44">
              <span className="relative grid overflow-hidden rounded-md border-2 border-line group-has-checked:border-primary">
                <Preview theme={choice === 'dark' ? 'dark' : 'light'} />
                {choice === 'system' && (
                  <span className="absolute inset-0 grid [clip-path:polygon(100%_0,100%_100%,0_100%)]">
                    <Preview theme="dark" />
                  </span>
                )}
              </span>
              <span className="absolute -top-2 -right-2 grid size-6 scale-50 place-items-center rounded-full border-2 border-bg bg-primary text-on-primary opacity-0 transition-[scale,opacity] duration-(--time-pop) ease-pop group-has-checked:scale-100 group-has-checked:opacity-100">
                <Check className="size-3.5" strokeWidth={3.5} />
              </span>
            </span>
            <span className="text-center font-bold text-label">{THEME_LABELS[choice]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
