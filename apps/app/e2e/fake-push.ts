/** The push functions of supabase/migrations/20261224190000_push.sql in memory, as far as the app can tell. */
type Slot = { type: string; id?: string; day?: string; time?: string }
type Item = { id: number; at: string; title: string; body: string; slots: Slot[] }
type Device = { user: string; platform: string; token: string; items: Item[]; told: Slot[] }

const isSlot = ({ type, id, day }: Slot) => typeof type === 'string' && !!(id || day)
const isItem = ({ id, at, title, body, slots }: Item) =>
  Number.isInteger(id) &&
  id > 0 &&
  id < 2 ** 31 &&
  !Number.isNaN(Date.parse(at)) &&
  title !== '' &&
  typeof body === 'string' &&
  slots.length > 0 &&
  slots.every((slot) => isSlot(slot) && slot.day && slot.time)
const covers = (done: Slot, slot: Slot) =>
  Object.entries(done).every(([key, value]) => slot[key as keyof Slot] === value)

export class FakePush {
  /** By the id that each made for itself. */
  readonly devices = new Map<string, Device>()
  readonly calls: { name: string; args: Record<string, unknown> }[] = []
  /** Answers the next calls with this error. */
  error: { status: number; message: string } | undefined

  answer(user: string, name: string, args: Record<string, unknown>) {
    if (!['save_push_plan', 'drop_push_plan', 'tell_devices'].includes(name)) return undefined
    this.calls.push({ name, args })
    if (this.error) return refusal(this.error.message, this.error.status)
    const device = args.device as string
    if (name === 'save_push_plan') return this.save(user, args as never)
    if (name === 'drop_push_plan') {
      if (this.devices.get(device)?.user === user) this.devices.delete(device)
      return { status: 204, body: null }
    }
    return this.tell(user, device, args.done as Slot[])
  }

  forget(user: string) {
    for (const [id, each] of this.devices) if (each.user === user) this.devices.delete(id)
  }

  private save(
    user: string,
    given: { device: string; platform: string; token: string; items: Item[] },
  ) {
    const { device, platform, token, items } = given
    if (!device || !['android', 'web'].includes(platform) || !token) return refusal('bad_device')
    if (items.length > 200 || JSON.stringify(items).length > 200_000) return refusal('too_large')
    const isTwice = new Set(items.map(({ id }) => id)).size < items.length
    if (!items.every(isItem) || isTwice) return refusal('bad_items')
    // A token reaches one phone, so it belongs to one account.
    for (const [id, each] of this.devices) {
      if (each.token === token && id !== device) this.devices.delete(id)
    }
    const told = this.devices.get(device)?.told ?? []
    this.devices.set(device, { user, platform, token, items, told })
    return { status: 204, body: null }
  }

  private tell(user: string, device: string, done: Slot[]) {
    if (done.length > 100 || !done.every(isSlot)) return refusal('bad_items')
    let phones = 0
    for (const [id, each] of this.devices) {
      if (each.user !== user || id === device) continue
      phones++
      each.told.push(...done)
      each.items = each.items
        .map((item) => ({
          ...item,
          slots: item.slots.filter((slot) => !done.some((one) => covers(one, slot))),
        }))
        .filter(({ slots }) => slots.length > 0)
    }
    return { status: 200, body: phones }
  }
}

const refusal = (message: string, status = 400) => ({ status, body: { code: 'P0001', message } })
