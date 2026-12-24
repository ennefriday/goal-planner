/** Finding one's way in a tree of goals and what is under them, when choosing what something belongs to. */
interface Branch<T> {
  id: string
  title: string
  under: T[]
}

export interface Line<T> {
  item: T
  /** How far below the top it is. */
  depth: number
  /** The names above it, from the top down. */
  above: string[]
}

/** Every item of the tree, each followed by what is under it. */
export function allLines<T extends Branch<T>>(tree: readonly T[], above: string[] = []): Line<T>[] {
  return tree.flatMap((item) => [
    { item, depth: above.length, above },
    ...allLines(item.under, [...above, item.title]),
  ])
}

/** The items on the way to one item, itself included. Empty when it isn't in the tree. */
export function wayTo<T extends Branch<T>>(tree: readonly T[], id: string | null): T[] {
  for (const item of tree) {
    if (item.id === id) return [item]
    const rest = wayTo(item.under, id)
    if (rest.length > 0) return [item, ...rest]
  }
  return []
}

/**
 * What a picker shows: the top of the tree, opened only along the way to the chosen item. With `most`, only
 * the first few at the top, and always the one that holds the chosen item.
 */
export function openLines<T extends Branch<T>>(
  tree: readonly T[],
  chosen: string | null,
  most = Number.POSITIVE_INFINITY,
): Line<T>[] {
  const way = new Set(wayTo(tree, chosen).map(({ id }) => id))
  const visit = (items: readonly T[], above: string[]): Line<T>[] =>
    items.flatMap((item) => [
      { item, depth: above.length, above },
      ...(way.has(item.id) ? visit(item.under, [...above, item.title]) : []),
    ])
  return visit(
    tree.filter((item, index) => index < most || way.has(item.id)),
    [],
  )
}

const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase().trim()

/** Does a name have every typed word in it, in any order? */
export function hasWords(name: string, typed: string): boolean {
  const text = plain(name)
  return plain(typed)
    .split(/\s+/)
    .every((word) => text.includes(word))
}

/** The items whose name has every typed word in it. */
export const findLines = <T extends Branch<T>>(tree: readonly T[], typed: string): Line<T>[] =>
  allLines(tree).filter(({ item }) => hasWords(item.title, typed))
