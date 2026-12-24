/** "Remind me on this computer". Kept on this computer only, until someone signs out. A phone always reminds. */
import { useLive } from '@goalwren/data/react'
import { platform } from '@goalwren/platform/device'
import { create } from 'zustand'
import { deviceId } from '../push/device'
import { readNote, saveNote } from './phone-store'

const KEY = 'goalwren.remind-here'

type Here = {
  /** What the user said. Until then it goes by the two below. */
  chosen?: boolean
  /** There was something with a time to remind at. */
  hadFirst?: boolean
}
const useHere = create<Here>(() => readNote<Here>(KEY, {}))

function save(here: Here) {
  useHere.setState(here, true)
  saveNote(KEY, here)
}

export const chooseHere = (chosen: boolean) => save({ ...useHere.getState(), chosen })

export function rememberFirst() {
  const here = useHere.getState()
  if (onComputer() && !here.hadFirst) save({ ...here, hadFirst: true })
}

export const forgetHere = () => save({})

export const onComputer = () => platform() === 'windows'

export interface RemindsHere {
  /** Undefined until it is known. */
  isOn: boolean | undefined
  /** It isn't on yet, and will be with the first thing that has a time. */
  isWaiting: boolean
  /** Nobody chose, and a phone reminds already. */
  byPhone: boolean
}

/** Does this device remind? Nothing should remind twice, so a computer leaves it to a phone until told otherwise. */
export function useRemindsHere(): RemindsHere {
  const { chosen, hadFirst } = useHere()
  const { value: hasPhone } = useLive((data) => data.devices.hasOtherPhone(deviceId()), [])
  if (!onComputer()) return { isOn: true, isWaiting: false, byPhone: false }
  if (chosen !== undefined) return { isOn: chosen, isWaiting: false, byPhone: false }
  if (hasPhone === undefined) return { isOn: undefined, isWaiting: false, byPhone: false }
  return { isOn: !hasPhone && !!hadFirst, isWaiting: !hasPhone && !hadFirst, byPhone: hasPhone }
}
