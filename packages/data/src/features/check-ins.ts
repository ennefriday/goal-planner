import { addDays, type Day, daysBetween } from '@goalwren/domain'
import { fixedId } from '../ids'
import { check, eveningInput, type Input, InputError, morningInput } from '../input'
import type { Store, Writer } from '../store'
import type { Columns, Row } from '../tables'
import { live } from '../tree'
import { awardForCheckIns } from './badges'

export interface CheckInSaved {
  /** The user's very first check-in. */
  first: boolean
}

export function checkIns(store: Store) {
  const { db, userId } = store

  /**
   * `day` is the day on screen, so that words typed before midnight and saved just after it stay with their day.
   * After travelling it can also be the day after the device's.
   */
  const save = async (
    writer: Writer,
    day: Day = writer.today,
    columns: Partial<Columns<'check_ins'>>,
  ): Promise<CheckInSaved> => {
    if (Math.abs(daysBetween(day, writer.today)) > 1) throw new InputError('That day is over')
    // On a new device the earlier ones may not be here yet.
    const complete = (await writer.db.state.get('sync'))?.complete
    const first = Boolean(complete) && (await writer.db.check_ins.count()) === 0
    await writer.save('check_ins', fixedId('check_ins', userId, day), { day, ...columns })
    await awardForCheckIns(writer)
    return { first }
  }

  return {
    /** The morning half: up to three tasks that matter. */
    saveMorning: (input: Input<typeof morningInput>, day?: Day): Promise<CheckInSaved> =>
      store.write(async (writer) => {
        const { topTaskIds } = check(morningInput, input)
        for (const id of topTaskIds) await writer.need('tasks', id)
        return save(writer, day, { topTaskIds, morningAt: writer.at })
      }),

    /** The evening half. Only the mood is needed, and once it is there the rest can come by itself. */
    saveEvening: (input: Input<typeof eveningInput>, day?: Day): Promise<CheckInSaved> =>
      store.write(async (writer) => {
        const columns = check(eveningInput, input)
        const before = await db.check_ins.get(fixedId('check_ins', userId, day ?? writer.today))
        if (!columns.mood && !before?.mood) throw new InputError('Choose a face first')
        return save(writer, day, { ...columns, eveningAt: writer.at })
      }),

    get: async (day: Day): Promise<Row<'check_ins'> | null> =>
      (await db.check_ins.get(fixedId('check_ins', userId, day))) ?? null,

    /** What the user wanted to improve, from the evening before this day. */
    improveFor: async (day: Day): Promise<string | null> =>
      (await db.check_ins.get(fixedId('check_ins', userId, addDays(day, -1))))?.improve ?? null,

    /** Newest first. */
    list: async (limit = 30): Promise<Row<'check_ins'>[]> =>
      live(await db.check_ins.orderBy('day').reverse().limit(limit).toArray()),
  }
}
