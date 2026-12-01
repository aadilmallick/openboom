import type { ReactNode } from 'react'
import { GoLiveModal } from './GoLiveModal'
import { RecordingsModal } from './RecordingsModal'
import { ShortcutsModal } from './ShortcutsModal'
import { TrimModal } from './TrimModal'

export function recordingsModals(): ReactNode {
  return (
    <>
      <ShortcutsModal />
      <TrimModal />
      <RecordingsModal />
      <GoLiveModal />
    </>
  )
}
