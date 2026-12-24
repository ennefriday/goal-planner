import { useCallback, useState } from 'react'

/** How wide something is, in pixels. 0 until it is on the page. */
export function useWidth(): [(node: HTMLElement | null) => (() => void) | undefined, number] {
  const [width, setWidth] = useState(0)
  const measure = useCallback((node: HTMLElement | null) => {
    if (!node) return
    setWidth(node.clientWidth)
    const watcher = new ResizeObserver(() => setWidth(node.clientWidth))
    watcher.observe(node)
    return () => watcher.disconnect()
  }, [])
  return [measure, width]
}
