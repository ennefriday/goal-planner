import { cx, Sheet, Switch } from '@goalwren/ui/components'
import { PLACES } from '../nav'
import { Key } from './key-cap'
import { isMac, switchKeys, useKeys } from './store'

/** Every shortcut, and the switch for the single keys. */
export function ShortcutsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const on = useKeys((keys) => keys.on)
  const lines = [
    { name: 'Search', keys: [isMac() ? '⌘' : 'Ctrl', 'K'], always: true },
    { name: 'Add a task', keys: ['N'] },
    { name: 'Today', keys: ['T'] },
    { name: 'Open a place in the menu', keys: ['1', '–', String(PLACES.length)] },
    { name: 'This list', keys: ['?'] },
  ]
  return (
    <Sheet open={open} onClose={onClose} title="Keyboard shortcuts">
      <dl className="rounded-lg bg-surface px-pad-md">
        {lines.map(({ name, keys, always }) => (
          <div
            key={name}
            className={cx(
              'flex min-h-13 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-line border-b py-2 last:border-b-0',
              !on && !always && 'text-muted',
            )}
          >
            <dt className="min-w-0 break-words font-semibold">{name}</dt>
            <dd className="ml-auto flex items-center gap-1">
              {keys.map((key) =>
                key === '–' ? (
                  <span key={key} className="px-0.5 text-muted">
                    to
                  </span>
                ) : (
                  <Key key={key}>{key}</Key>
                ),
              )}
              {!on && !always && <span className="sr-only">, off</span>}
            </dd>
          </div>
        ))}
      </dl>
      <div className="pt-3">
        <Switch
          label="Keyboard shortcuts"
          help="The single keys"
          checked={on}
          onChange={switchKeys}
        />
      </div>
    </Sheet>
  )
}
