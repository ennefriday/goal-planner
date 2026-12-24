import type { Ref } from 'react'
import { useWide } from './use-wide'

type SubHeadingProps = { id?: string; ref?: Ref<HTMLHeadingElement>; children: string }

/** A heading inside a page. The page's own name is one level up, which on a wide screen is one level more. */
export function SubHeading(props: SubHeadingProps) {
  const wide = useWide()
  const Heading = wide ? 'h3' : 'h2'
  const size = wide ? 'text-body' : 'text-title'
  // It can be given the focus, when what had it is gone.
  return <Heading tabIndex={-1} className={`font-bold outline-none ${size}`} {...props} />
}
