import { openNotesWindow } from './notesWindow'
import { useRuntimeStore } from '../store/useRuntimeStore'

export async function toggleNotes(): Promise<void> {
  const runtime = useRuntimeStore.getState()

  if (runtime.notesOpen) {
    const win = runtime.notesWindow
    runtime.setNotesWindow(null)
    runtime.setNotesOpen(false)
    win?.close()
    return
  }

  runtime.setNotesOpen(true)
  const win = await openNotesWindow()
  if (!win) {
    runtime.toast('Popups are blocked — showing the notes inside the studio', 'info')
    return
  }
  runtime.setNotesWindow(win)
  win.addEventListener('pagehide', () => {
    const next = useRuntimeStore.getState()
    if (next.notesWindow === win) next.setNotesWindow(null)
  })
}

export function closeNotes(): void {
  const runtime = useRuntimeStore.getState()
  runtime.notesWindow?.close()
  runtime.setNotesWindow(null)
  runtime.setNotesOpen(false)
}
