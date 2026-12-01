import { useEffect, useRef, useState } from 'react'
import { Download, Film, HardDrive, Play, Scissors, Trash2, X } from 'lucide-react'
import { exportName, formatBytes, formatDate, formatDuration } from '../lib/format'
import { refreshLibrary, removeRecording } from '../lib/library'
import { getRecordingFile } from '../storage/opfs'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { useRuntimeStore, type RecordingMeta } from '../store/useRuntimeStore'
import { EmptyState } from './ui'

export function RecordingsModal() {
  const modal = useRuntimeStore((state) => state.modal)
  const recordings = useRuntimeStore((state) => state.recordings)
  const storage = useRuntimeStore((state) => state.storage)
  const setModal = useRuntimeStore((state) => state.setModal)
  const openTrim = useRuntimeStore((state) => state.openTrim)
  const toast = useRuntimeStore((state) => state.toast)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const openedRef = useRef(false)
  const trapRef = useFocusTrap<HTMLDivElement>(modal === 'recordings')

  useEffect(() => {
    if (modal === 'recordings' && !openedRef.current) {
      openedRef.current = true
      void refreshLibrary()
    }
    if (modal !== 'recordings') openedRef.current = false
  }, [modal])

  if (modal !== 'recordings') return null

  const usedPct = storage.quota > 0 ? Math.min(100, (storage.usage / storage.quota) * 100) : 0

  const saveToDisk = async (meta: RecordingMeta) => {
    setBusy(meta.id)
    try {
      const file = await getRecordingFile(meta.fileName)
      if (!file) throw new Error('That file is missing from local storage')
      const { saveBlob } = await import('../engine/Trimmer')
      const outcome = await saveBlob(file, exportName(meta.title, meta.extension))
      if (outcome !== 'canceled') toast('Saved to disk', 'success')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not save that take', 'error')
    } finally {
      setBusy(null)
    }
  }

  const remove = async (meta: RecordingMeta) => {
    if (confirmId !== meta.id) {
      setConfirmId(meta.id)
      return
    }
    setBusy(meta.id)
    try {
      await removeRecording(meta)
      setConfirmId(null)
      toast('Take deleted', 'info')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Recordings library" data-testid="recordings-modal">
      <div className="modal-panel max-w-3xl" ref={trapRef} tabIndex={-1}>
        <header className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300">
              <Film className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-white">Recordings</h2>
              <p className="text-[11px] text-ink-500">Local takes in the origin private file system</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={() => setModal('none')} aria-label="Close recordings library">
            <X className="size-4" />
          </button>
        </header>

        <div className="space-y-2 border-b border-white/[0.05] px-5 py-3">
          <div className="flex items-center justify-between text-[10.5px] text-ink-400">
            <span className="flex items-center gap-1.5">
              <HardDrive className="size-3.5" />
              {formatBytes(storage.usage)} of {formatBytes(storage.quota)} used
            </span>
            <span>{recordings.length} takes</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
            <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-sky-400" style={{ width: `${Math.max(1, usedPct)}%` }} />
          </div>
          <p className="text-[10px] text-ink-500">
            Chrome can evict local files under disk pressure — save the takes you care about to your Mac.
          </p>
        </div>

        <div className="scroll-area max-h-[58vh] space-y-2 p-4">
          {recordings.length === 0 ? (
            <EmptyState
              icon={<Film className="size-4" />}
              title="No takes yet"
              body="Hit Record in the green room. Pausing splits the take into clips without breaking audio sync."
            />
          ) : (
            recordings.map((meta) => (
              <div
                key={meta.id}
                className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5"
                data-testid={`recording-${meta.id}`}
              >
                <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-ink-950">
                  {meta.thumbnail ? (
                    <img src={meta.thumbnail} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-ink-600">
                      <Film className="size-5" />
                    </div>
                  )}
                  <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1 font-mono text-[9px] text-white">
                    {formatDuration(meta.durationSec)}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium text-ink-100">{meta.title}</p>
                  <p className="mt-0.5 truncate text-[10.5px] text-ink-500">
                    {formatDate(meta.createdAt)} · {formatBytes(meta.sizeBytes)} · {meta.videoCodec}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-[10px] text-ink-500">
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono uppercase">{meta.extension}</span>
                    {meta.clips.length > 0 ? <span>{meta.clips.length} clip breaks</span> : <span>Single clip</span>}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    className="icon-btn size-8"
                    onClick={() => openTrim(meta)}
                    aria-label={`Play and trim ${meta.title}`}
                    data-testid={`trim-${meta.id}`}
                  >
                    <Play className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn size-8"
                    onClick={() => void saveToDisk(meta)}
                    disabled={busy === meta.id}
                    aria-label={`Save ${meta.title} to disk`}
                  >
                    <Download className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    className={
                      confirmId === meta.id
                        ? 'btn btn-sm border-live-500/50 bg-live-500/20 text-live-300'
                        : 'icon-btn size-8 hover:text-live-400'
                    }
                    onClick={() => void remove(meta)}
                    disabled={busy === meta.id}
                    aria-label={confirmId === meta.id ? `Confirm delete ${meta.title}` : `Delete ${meta.title}`}
                  >
                    {confirmId === meta.id ? 'Confirm' : <Trash2 className="size-3.5" />}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <footer className="flex items-center justify-between border-t border-white/[0.07] px-5 py-3 text-[10.5px] text-ink-500">
          <span className="flex items-center gap-1.5">
            <Scissors className="size-3.5" />
            Trimming re-muxes without re-encoding when the codec allows.
          </span>
          <button type="button" className="btn btn-sm" onClick={() => setModal('none')}>
            Done
          </button>
        </footer>
      </div>
    </div>
  )
}
