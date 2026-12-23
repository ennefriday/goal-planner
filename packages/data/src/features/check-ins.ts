import { addDays, type Day } from '@goalwren/domain'
import { fixedId } from '../ids'
import { check, eveningInput, type Input, morningInput } from '../input'
import type { Store, Writer } from '../store'
import type { Columns, Row } from '../tables'
import { live } from '../tree'
import { awardForCheckIns } from './badges'

export function checkIns(store: Store) {
  const { db, userId } = store

  const save = async (writer: Writer, columns: Partial<Columns<'check_ins'>>) => {
    const id = fixedId('check_ins', userId, writer.today)
    await writer.save('check_ins', id, { day: writer.today, ...columns })
    await awardForCheckIns(writer)
  }

  return {
    /** Today's morning half: up to three tasks that matter. */
    saveMorning: (input: Input<typeof morningInput>): Promise<void> =>
      store.write(async (writer) => {
        const { topTaskIds } = check(morningInput, input)
        for (const id of topTaskIds) await writer.need('tasks', id)
        await save(writer, { topTaskIds, morningAt: writer.at })
      }),

    /** Today's evening half. Only the mood is needed. */
    saveEvening: (input: Input<typeof eveningInput>): Promise<void> =>
      store.write((writer) =>
        save(writer, { ...check(eveningInput, input), eveningAt: writer.at }),
      ),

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
