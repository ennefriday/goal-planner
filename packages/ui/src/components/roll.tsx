import { memo, useState } from 'react'
import { isStill } from './motion'
import { rollParts } from './roll-parts'

/**
 * Words with numbers in them, such as "2 of 6 done". A number that changes rolls to its new value. The page always
 * holds only the new words, in one piece again once it has rolled, so a screen reader never hears the way there.
 */
export const Roll = memo(function Roll({ children: now }: { children: string }) {
  const [shown, setShown] = useState({ now, before: '' })
  if (now !== shown.now) setShown({ now, before: isStill() ? '' : shown.now })
  const parts = shown.before ? rollParts(shown.before, now) : []
  if (!parts.some(({ from }) => from !== undefined)) return now
  return (
    <span key={now} onAnimationEnd={() => setShown({ now, before: '' })}>
      {parts.map(({ text, from, up }, index) =>
        from === undefined ? (
          text
        ) : (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: these never change places
            key={index}
            data-from={from}
            className={up ? 'roll roll-up' : 'roll'}
          >
            <span>{text}</span>
          </span>
        ),
      )}
    </span>
  )
})
