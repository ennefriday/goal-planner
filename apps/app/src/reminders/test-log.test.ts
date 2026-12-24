import { beforeEach, describe, expect, it, vi } from 'vitest'
import { recordAction, sendServerTest, sendTest, useTestLog } from './test-log'

const scheduleReminder = vi.hoisted(() => vi.fn())
const sendThroughServer = vi.hoisted(() => vi.fn())
vi.mock('../push/saving', () => ({ sendThroughServer }))
vi.mock('@goalwren/platform/reminders', () => ({
  scheduleReminder,
  forServer: (reminder: object) => reminder,
  SNOOZE_MINUTES: 10,
}))

const tests = () => useTestLog.getState().tests
const tap = (action: 'done' | 'snooze' | 'open', at = tests()[0]?.at ?? '') =>
  recordAction({
    action,
    id: tests()[0]?.id ?? 0,
    slots: [],
    title: 'Test reminder',
    body: '',
    at: new Date(at),
  })

beforeEach(async () => {
  vi.useFakeTimers({ now: new Date('2026-12-23T14:30:00Z') })
  useTestLog.setState({ tests: [] })
  scheduleReminder.mockReset().mockResolvedValue({ ok: true, exact: true })
  await sendTest(5, () => '14:35')
})

describe('the test list', () => {
  it('records the scheduled time', () => {
    expect(tests()).toMatchObject([{ at: '2026-12-23T14:35:00.000Z', exact: true }])
  })

  it('adds nothing when scheduling fails', async () => {
    scheduleReminder.mockResolvedValue({ ok: false, reason: 'off' })
    await sendTest(1, () => '')
    expect(tests()).toHaveLength(1)
  })

  it('keeps the first Done time', async () => {
    vi.setSystemTime(new Date('2026-12-23T14:36:00Z'))
    await tap('done')
    vi.setSystemTime(new Date('2026-12-23T15:00:00Z'))
    await tap('done')
    expect(tests()[0]?.outcome).toEqual({ kind: 'done', at: '2026-12-23T14:36:00.000Z' })
  })

  it('does not call an opened reminder done', async () => {
    await tap('open')
    expect(tests()[0]?.outcome?.kind).toBe('opened')
  })

  it('snoozes once, even if the tap arrives twice', async () => {
    const due = tests()[0]?.at
    vi.setSystemTime(new Date('2026-12-23T14:36:00Z'))
    await tap('snooze', due)
    await tap('snooze', due)
    expect(scheduleReminder).toHaveBeenCalledTimes(2)
    expect(tests()[0]).toMatchObject({ at: '2026-12-23T14:46:00.000Z', snoozed: true })
  })

  it('says when a snooze could not be set', async () => {
    scheduleReminder.mockResolvedValue({ ok: false, reason: 'failed' })
    await tap('snooze')
    expect(tests()[0]?.outcome?.kind).toBe('snooze-failed')
  })

  it('lists one that comes from the server, once the server has it', async () => {
    sendThroughServer.mockResolvedValue(true)
    expect(await sendServerTest(() => '14:32')).toEqual({ ok: true })
    expect(sendThroughServer.mock.calls[0]?.[0]).toMatchObject({
      title: 'Test reminder',
      slots: [{ type: 'test', day: '2026-12-23', time: '00:00' }],
    })
    expect(tests()[0]).toMatchObject({ at: '2026-12-23T14:32:00.000Z', exact: false })
    await tap('done')
    expect(tests()[0]?.outcome?.kind).toBe('done')

    sendThroughServer.mockResolvedValue(false)
    expect(await sendServerTest(() => '')).toEqual({ ok: false })
    expect(tests()).toHaveLength(2)
  })
})
