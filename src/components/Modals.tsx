import { GoLiveModal } from './GoLiveModal'
import { RecordingsModal } from './RecordingsModal'
import { ShortcutsModal } from './ShortcutsModal'
import { TrimModal } from './TrimModal'

export function Modals() {
  return (
    <>
      <ShortcutsModal />
      <TrimModal />
      <RecordingsModal />
      <GoLiveModal />
    </>
  )
}
