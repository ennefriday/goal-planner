/** A positive 32-bit number, always the same for the same text (FNV-1a). */
export function reminderId(text: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193)
  }
  return hash >>> 1 || 1
}

/** Gives each its number. If two texts ever give the same one, the later reminder takes the next. */
export function withIds<T extends { key: string }>(
  drafts: T[],
): (Omit<T, 'key'> & { id: number })[] {
  const taken = new Set<number>()
  return drafts.map(({ key, ...draft }) => {
    let id = reminderId(key)
    while (taken.has(id)) id = (id % 0x7fffffff) + 1
    taken.add(id)
    return { id, ...draft }
  })
}
