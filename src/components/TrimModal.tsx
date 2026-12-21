import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Loader2, Scissors, Smartphone, Trash2, X } from 'lucide-react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { clamp, exportName, formatBytes, formatDuration } from '../lib/format'
import { removeRecording } from '../lib/library'
import { getRecordingFile } from '../storage/opfs'
import { useRuntimeStore } from '../store/useRuntimeStore'
import { Segmented } from './ui'

type Aspect = 'wide' | 'vertical'

const ASPECTS: { id: Aspect; label: string }[] = [
  { id: 'wide', label: '16:9' },
  { id: 'vertical', label: '9:16' },
]

export function TrimModal() {
  const modal = useRuntimeStore((state) => state.modal)
  const target = useRuntimeStore((state) => state.trimTarget)
  const setModal = useRuntimeStore((state) => state.setModal)
  const toast = useRuntimeStore((state) => state.toast)
  const [file, setFile] = useState<File | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [start, setStart] = useState(0)
  const [end, setEnd] = useState(0)
  const [aspect, setAspect] = useState<Aspect>('wide')
  const [progress, setProgress] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const createdUrl = useRef<string | null>(null)
  const trapRef = useFocusTrap<HTMLDivElement>(modal === 'trim' && !!target)

  useEffect(() => {
    if (modal !== 'trim' || !target) return
    let active = true
    void getRecordingFile(target.fileName).then((loaded) => {
      if (!active) return
      setFile(loaded)
      if (createdUrl.current) URL.revokeObjectURL(createdUrl.current)
      if (loaded) {
        const objectUrl = URL.createObjectURL(loaded)
        createdUrl.current = objectUrl
        setUrl(objectUrl)
        setStart(0)
        setEnd(Math.max(0.1, target.durationSec))
      }
    })
    return () => {
      active = false
    }
  }, [modal, target])

  useEffect(() => {
    return () => {
      if (createdUrl.current) URL.revokeObjectURL(createdUrl.current)
      createdUrl.current = null
    }
  }, [])

  const duration = target?.durationSec ?? 0
  const selection = Math.max(0, end - start)
  const markers = useMemo(
    () => (target?.clips ?? []).filter((clip) => clip > 0.15 && clip < duration - 0.15).sort((a, b) => a - b),
    [target, duration],
  )
  const segments = useMemo(() => {
    const bounds = [0, ...markers, duration]
    return bounds.slice(0, -1).map((segmentStart, index) => ({
      index,
      start: segmentStart,
      end: bounds[index + 1],
    }))
  }, [markers, duration])

  if (modal !== 'trim' || !target) return null

  const runExport = async (from: number, to: number, name: string) => {
    if (!file) return
    setBusy(true)
    setProgress(0)
    try {
      const { saveBlob, trimRecording } = await import('../engine/Trimmer')
      const blob = await trimRecording(file, target.extension, from, to, {
        vertical: aspect === 'vertical',
        onProgress: setProgress,
      })
      const outcome = await saveBlob(blob, exportName(name, target.extension))
      if (outcome !== 'canceled') toast(aspect === 'vertical' ? '9:16 clip exported' : 'Clip exported', 'success')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Trim failed', 'error')
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  const saveFull = async () => {
    if (!file) return
    setBusy(true)
    try {
      const { saveBlob } = await import('../engine/Trimmer')
      const outcome = await saveBlob(file, exportName(target.title, target.extension))
      if (outcome !== 'canceled') toast('Take saved to disk', 'success')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Export failed', 'error')
    } finally {
      setBusy(false)
    }
  }

  const removeTake = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    setBusy(true)
    try {
      await removeRecording(target)
      toast('Take deleted', 'info')
      setModal('none')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Trim and export" data-testid="trim-modal">
      <div className="modal-panel max-w-3xl" ref={trapRef} tabIndex={-1}>
        <header className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Trim &amp; export</h2>
            <p className="text-[11px] text-ink-500">
              {target.title} · {formatBytes(target.sizeBytes)} · {target.videoCodec}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              setModal('none')
              setConfirmDelete(false)
            }}
            aria-label="Close trim"
          >
            <X className="size-4" />
          </button>
        </header>

        <div className="scroll-area max-h-[78vh] space-y-4 p-5">
          <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
            {url ? (
              <video
                ref={videoRef}
                src={url}
                controls
                playsInline
                className="max-h-[40vh] w-full bg-black"
                data-testid="trim-video"
              />
            ) : (
              <div className="flex h-48 items-center justify-center text-[11px] text-ink-500">Loading take…</div>
            )}
          </div>

          <div className="space-y-3 rounded-xl border border-white/[0.07] bg-ink-950/60 p-3">
            <div className="flex items-center justify-between text-[11px] text-ink-400">
              <span className="font-mono">
                {formatDuration(start)} → {formatDuration(end)}
              </span>
              <span className="font-mono text-ink-300">{formatDuration(selection)} selected</span>
            </div>

            <div className="relative h-8">
              <div className="absolute inset-x-0 top-3.5 h-1.5 rounded-full bg-white/[0.08]">
                <div
                  className="absolute h-full rounded-full bg-brand-500/70"
                  style={{
                    left: `${duration ? (start / duration) * 100 : 0}%`,
                    width: `${duration ? (selection / duration) * 100 : 0}%`,
                  }}
                />
              </div>
              {markers.map((marker) => (
                <span
                  key={marker}
                  title={`Clip break at ${formatDuration(marker)}`}
                  className="absolute top-1 h-6 w-0.5 rounded bg-amber-300/70"
                  style={{ left: `${duration ? (marker / duration) * 100 : 0}%` }}
                />
              ))}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="label block">Start</span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.1, duration)}
                  step={0.05}
                  value={start}
                  aria-label="Trim start"
                  data-testid="trim-start"
                  onChange={(event) => {
                    const value = clamp(Number(event.target.value), 0, end - 0.1)
                    setStart(value)
                    if (videoRef.current) videoRef.current.currentTime = value
                  }}
                  style={{ '--range-progress': `${duration ? (start / duration) * 100 : 0}%` } as React.CSSProperties}
                />
              </label>
              <label className="space-y-1">
                <span className="label block">End</span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.1, duration)}
                  step={0.05}
                  value={end}
                  aria-label="Trim end"
                  data-testid="trim-end"
                  onChange={(event) => {
                    const value = clamp(Number(event.target.value), start + 0.1, duration)
                    setEnd(value)
                    if (videoRef.current) videoRef.current.currentTime = value
                  }}
                  style={{ '--range-progress': `${duration ? (end / duration) * 100 : 0}%` } as React.CSSProperties}
                />
              </label>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="w-[190px]">
                <span className="label mb-1.5 block">Aspect</span>
                <Segmented
                  label="Export aspect"
                  testId="trim-aspect"
                  options={ASPECTS}
                  value={aspect}
                  onChange={setAspect}
                />
              </div>
              <div className="flex items-center gap-2">
                <button type="button" className="btn btn-sm" onClick={() => void saveFull()} disabled={busy || !file}>
                  <Download className="size-3.5" />
                  Save full take
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => void runExport(start, end, `${target.title} trimmed`)}
                  disabled={busy || !file || selection < 0.15}
                  data-testid="export-trim"
                >
                  {busy ? <Loader2 className="size-3.5 animate-spin" /> : aspect === 'vertical' ? <Smartphone className="size-3.5" /> : <Scissors className="size-3.5" />}
                  Export {aspect === 'vertical' ? '9:16 ' : 'trimmed '}
                  {target.extension.toUpperCase()}
                </button>
              </div>
            </div>

            {progress !== null ? (
              <div className="h-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-brand-400 transition-[width]"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
            ) : null}
          </div>

          {segments.length > 1 ? (
            <div className="space-y-2 rounded-xl border border-white/[0.07] bg-ink-950/60 p-3" data-testid="clip-list">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400">
                Clip breaks from pause/resume
              </p>
              {segments.map((segment) => (
                <div key={segment.index} className="flex items-center gap-2 text-[11px]">
                  <span className="kbd shrink-0">{segment.index + 1}</span>
                  <span className="font-mono text-ink-400">
                    {formatDuration(segment.start)} → {formatDuration(segment.end)}
                  </span>
                  <span className="text-ink-600">{formatDuration(segment.end - segment.start)}</span>
                  <button
                    type="button"
                    className="btn btn-sm ml-auto"
                    disabled={busy || !file || segment.end - segment.start < 0.15}
                    onClick={() => void runExport(segment.start, segment.end, `${target.title} clip ${segment.index + 1}`)}
                    data-testid={`export-clip-${segment.index}`}
                  >
                    <Scissors className="size-3" />
                    Export
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <div className="flex items-center justify-between">
            <button
              type="button"
              className={
                confirmDelete
                  ? 'btn btn-sm border-live-500/50 bg-live-500/20 text-live-200'
                  : 'btn btn-sm text-ink-400 hover:text-live-300'
              }
              onClick={() => void removeTake()}
              disabled={busy}
              data-testid="delete-take"
            >
              <Trash2 className="size-3.5" />
              {confirmDelete ? 'Confirm delete' : 'Delete take'}
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setModal('none')}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
