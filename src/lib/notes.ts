import { openNotesWindow } from './notesWindow'
import { useRuntimeStore } from '../store/useRuntimeStore'

let openToken = 0

export async function toggleNotes(): Promise<void> {
  const runtime = useRuntimeStore.getState()

  if (runtime.notesOpen) {
    openToken += 1
    const win = runtime.notesWindow
    runtime.setNotesWindow(null)
    runtime.setNotesOpen(false)
    win?.close()
    return
  }

  const token = ++openToken
  runtime.setNotesOpen(true)
  const win = await openNotesWindow((opened) => {
    const next = useRuntimeStore.getState()
    if (token !== openToken || !next.notesOpen) return
    next.setNotesWindow(opened)
    opened.addEventListener('pagehide', () => {
      const current = useRuntimeStore.getState()
      if (current.notesWindow === opened) current.setNotesWindow(null)
    })
  })
  if (!win) {
    if (token === openToken) {
      runtime.toast('Popups are blocked — showing the notes inside the studio', 'info')
    }
    return
  }
  const latest = useRuntimeStore.getState()
  if (token !== openToken || !latest.notesOpen) {
    if (latest.notesWindow !== win) win.close()
  }
}

export function closeNotes(): void {
  openToken += 1
  const runtime = useRuntimeStore.getState()
  runtime.notesWindow?.close()
  runtime.setNotesWindow(null)
  runtime.setNotesOpen(false)
}
