import { TrashSection } from '../trash/section'
import { ExportSection } from './export'
import { RoomSection } from './room'

export function Data() {
  return (
    <>
      <RoomSection />
      <ExportSection />
      <TrashSection />
    </>
  )
}
