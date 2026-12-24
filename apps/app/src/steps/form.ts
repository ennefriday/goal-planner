const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Only what differs, so an edit never undoes what another device changed in the meantime. */
export function changesOf<T extends object>(form: T, before: T): Partial<T> {
  const changed = Object.entries(form).filter(
    ([key, value]) => !same(value, before[key as keyof T]),
  )
  return Object.fromEntries(changed) as Partial<T>
}

export const isChanged = <T extends object>(form: T, before: T) =>
  Object.keys(changesOf(form, before)).length > 0
