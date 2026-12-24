import { cx } from '@goalwren/ui/components'
import { useState } from 'react'

const LONG = 280

/** How the plan should work, in the user's own words. A long one starts shortened. */
export function Strategy({ text }: { text: string }) {
  const [all, setAll] = useState(false)
  const long = text.length > LONG || text.split('\n').length > 5
  return (
    <div className="max-w-[65ch]">
      <p className={cx('whitespace-pre-line break-words', long && !all && 'line-clamp-4')}>
        {text}
      </p>
      {long && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="pressable -ml-2 min-h-11 rounded-md px-2 font-semibold text-label"
        >
          {all ? 'Show less' : 'Read all'}
        </button>
      )}
    </div>
  )
}
