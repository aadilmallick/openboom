import {
  Circle,
  FolderOpen,
  Keyboard,
  Pause,
  PictureInPicture2,
  Play,
  Radio,
  Redo2,
  SlidersHorizontal,
  Square,
  Undo2,
  Zap,
} from 'lucide-react'
import { cn, formatDuration } from '../lib/format'
import { engine } from '../engine/StudioEngine'
import { useRuntimeStore } from '../store/useRuntimeStore'
import { useStudioStore } from '../store/useStudioStore'
import { useRemote } from './remote/RemoteContext'

export function TopBar() {
  const recording = useRuntimeStore((state) => state.recording)
  const elapsed = useRuntimeStore((state) => state.recordElapsed)
  const clips = useRuntimeStore((state) => state.clips)
  const recordings = useRuntimeStore((state) => state.recordings)
  const inspectorOpen = useRuntimeStore((state) => state.inspectorOpen)
  const remoteOpen = useRuntimeStore((state) => state.remoteOpen)
  const setModal = useRuntimeStore((state) => state.setModal)
  const setInspectorOpen = useRuntimeStore((state) => state.setInspectorOpen)
  const toast = useRuntimeStore((state) => state.toast)
  const stageOpen = useRuntimeStore((state) => state.stageOpen)
  const canUndo = useStudioStore((state) => state.past.length > 0)
  const canRedo = useStudioStore((state) => state.future.length > 0)
  const undo = useStudioStore((state) => state.undo)
  const redo = useStudioStore((state) => state.redo)
  const { openRemote } = useRemote()

  const isRecording = recording === 'recording'
  const isPaused = recording === 'paused'
  const isBusy = recording === 'starting' || recording === 'finalizing'

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-white/[0.06] bg-ink-950/70 px-4 backdrop-blur-xl">
      <div className="flex items-center gap-2.5">
        <span className="relative flex size-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-brand-400 via-brand-500 to-indigo-700 shadow-[0_8px_20px_-8px_rgba(99,102,241,0.9)]">
          <Zap className="size-4 text-white" strokeWidth={2.6} />
        </span>
        <div className="leading-none">
          <p className="text-[13px] font-semibold tracking-tight text-white">OpenBoom</p>
          <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.18em] text-ink-500">Live Studio</p>
        </div>
        <span className="ml-2 hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-medium text-ink-400 sm:flex">
          <span className="size-1.5 rounded-full bg-emerald-400" />
          100% local
        </span>
      </div>

      <div className="ml-2 flex min-w-0 flex-1 items-center justify-center">
        {recording === 'idle' ? (
          <div className="hidden items-center gap-2 text-[11px] text-ink-500 md:flex">
            <Radio className="size-3.5" />
            Green room — camera, screen and audio stay on this Mac
          </div>
        ) : (
          <div
            className="flex items-center gap-2 rounded-full border border-live-500/40 bg-live-500/10 px-3.5 py-1.5"
            data-testid="recording-banner"
            data-state={recording}
          >
            <span
              className={cn(
                'size-2 rounded-full bg-live-500',
                isRecording ? 'live-pulse' : isPaused ? 'bg-amber-400' : 'bg-live-400',
              )}
            />
            <span className="font-mono text-[13px] font-medium tabular-nums text-white">
              {formatDuration(elapsed)}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-live-400">
              {isPaused ? 'Paused' : recording === 'finalizing' ? 'Finalizing' : 'Recording'}
            </span>
            {clips.length > 0 ? (
              <span className="rounded-full bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-ink-200">
                {clips.length + 1} clips
              </span>
            ) : null}
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className={cn('btn btn-sm', isRecording || isPaused ? 'hidden' : '')}
          onClick={() => void engine.record()}
          disabled={isBusy}
          aria-label="Start recording"
          data-testid="record-button"
        >
          <Circle className="size-3.5 fill-live-500 text-live-500" />
          <span className="hidden lg:inline">Record</span>
        </button>

        {isRecording ? (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => engine.pauseRecording()}
            aria-label="Pause recording"
            data-testid="pause-button"
          >
            <Pause className="size-3.5" />
            <span className="hidden lg:inline">Pause</span>
          </button>
        ) : null}

        {isPaused ? (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => engine.resumeRecording()}
            aria-label="Resume recording"
            data-testid="resume-button"
          >
            <Play className="size-3.5" />
            <span className="hidden lg:inline">Resume</span>
          </button>
        ) : null}

        {isRecording || isPaused ? (
          <button
            type="button"
            className="btn btn-sm btn-live"
            onClick={() => void engine.stopRecording()}
            aria-label="Stop recording"
            data-testid="stop-button"
          >
            <Square className="size-3 fill-white" />
            <span className="hidden lg:inline">Stop</span>
          </button>
        ) : null}

        <span className="mx-1 h-6 w-px bg-white/[0.07]" />

        <button
          type="button"
          className="icon-btn"
          onClick={undo}
          disabled={!canUndo}
          aria-label="Undo last change"
          data-testid="undo-button"
          title="Undo (⌘Z)"
        >
          <Undo2 className="size-4" />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={redo}
          disabled={!canRedo}
          aria-label="Redo last change"
          data-testid="redo-button"
          title="Redo (⇧⌘Z)"
        >
          <Redo2 className="size-4" />
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={() => setModal('recordings')}
          aria-label="Open recordings library"
          data-testid="library-button"
          title="Recordings"
        >
          <span className="relative">
            <FolderOpen className="size-4" />
            {recordings.length > 0 ? (
              <span className="absolute -right-2 -top-2 rounded-full bg-brand-500 px-1 text-[9px] font-semibold leading-4 text-white">
                {recordings.length}
              </span>
            ) : null}
          </span>
        </button>

        <button
          type="button"
          className={cn('icon-btn', remoteOpen && 'border-brand-400/40 bg-brand-500/15 text-brand-300')}
          onClick={() => void openRemote()}
          aria-label="Toggle floating remote"
          aria-pressed={remoteOpen}
          data-testid="remote-button"
          title="Pop out remote"
        >
          <PictureInPicture2 className="size-4" />
        </button>

        <button
          type="button"
          className={cn('icon-btn hidden sm:inline-flex', stageOpen && 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300')}
          onClick={() => {
            engine.openStage()
            toast('Stage window opened — share it in Zoom, Meet or Teams', 'info')
          }}
          aria-label="Open stage window"
          aria-pressed={stageOpen}
          data-testid="stage-button"
          title="Stage output window"
        >
          <Radio className="size-4" />
        </button>

        <button
          type="button"
          className="btn btn-sm btn-primary ml-1"
          onClick={() => setModal('golive')}
          aria-label="Go live guide"
          data-testid="golive-button"
        >
          <Radio className="size-3.5" />
          <span className="hidden md:inline">Go Live</span>
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={() => setModal('shortcuts')}
          aria-label="Keyboard shortcuts"
          data-testid="shortcuts-button"
          title="Shortcuts"
        >
          <Keyboard className="size-4" />
        </button>

        <button
          type="button"
          className={cn('icon-btn', inspectorOpen && 'border-white/20 bg-white/[0.08] text-white')}
          onClick={() => setInspectorOpen(!inspectorOpen)}
          aria-label="Toggle inspector panel"
          aria-pressed={inspectorOpen}
          data-testid="inspector-toggle"
          title="Inspector"
        >
          <SlidersHorizontal className="size-4" />
        </button>
      </div>
    </header>
  )
}
