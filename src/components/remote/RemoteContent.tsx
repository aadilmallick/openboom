import { useState } from 'react'
import {
  Camera,
  Columns2,
  Mic,
  MicOff,
  Monitor,
  MonitorUp,
  Pause,
  PictureInPicture2,
  Play,
  Plus,
  Smartphone,
  Square,
  SquareUser,
  Timer,
  Video,
  VideoOff,
  X,
  ZoomIn,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { createPortal } from 'react-dom'
import { cn, formatDuration } from '../../lib/format'
import { LAYOUTS } from '../../lib/options'
import { REACTIONS } from '../../lib/reactions'
import type { LayoutId } from '../../types/studio'
import { engine } from '../../engine/StudioEngine'
import { extendTimer, toggleTimer } from '../../hooks/useTimer'
import { useRuntimeStore } from '../../store/useRuntimeStore'
import { useStudioStore } from '../../store/useStudioStore'
import { useRemote } from './RemoteContext'

const LAYOUT_ICONS: Record<LayoutId, LucideIcon> = {
  'camera-only': Camera,
  pip: PictureInPicture2,
  'side-by-side': Columns2,
  'presenter-overlay': SquareUser,
  'screen-only': Monitor,
  'mobile-frame': Smartphone,
}

export function RemoteLayer() {
  const { remoteOpen, pipWindow, closeRemote } = useRemote()

  if (!remoteOpen) return null

  if (pipWindow && !pipWindow.closed) {
    return createPortal(
      <div className="min-h-screen bg-ink-950 p-2">
        <RemoteContent inWindow onClose={closeRemote} />
      </div>,
      pipWindow.document.body,
    )
  }

  return <FloatingRemote onClose={closeRemote} />
}

function FloatingRemote({ onClose }: { onClose: () => void }) {
  const [position, setPosition] = useState({ x: Math.max(16, window.innerWidth - 424), y: 88 })

  return (
    <div
      className="fixed z-40 w-[392px] max-w-[calc(100vw-2rem)]"
      style={{ left: position.x, top: position.y }}
      data-testid="floating-remote"
    >
      <div
        className="cursor-grab active:cursor-grabbing"
        onPointerDown={(event) => {
          const target = event.currentTarget.parentElement
          if (!target) return
          const rect = target.getBoundingClientRect()
          const offsetX = event.clientX - rect.left
          const offsetY = event.clientY - rect.top
          const move = (moveEvent: PointerEvent) => {
            setPosition({
              x: Math.min(window.innerWidth - rect.width - 12, Math.max(12, moveEvent.clientX - offsetX)),
              y: Math.min(window.innerHeight - rect.height - 12, Math.max(12, moveEvent.clientY - offsetY)),
            })
          }
          const up = () => {
            window.removeEventListener('pointermove', move)
            window.removeEventListener('pointerup', up)
          }
          window.addEventListener('pointermove', move)
          window.addEventListener('pointerup', up)
        }}
      >
        <RemoteContent onClose={onClose} />
      </div>
    </div>
  )
}

export function RemoteContent({ inWindow = false, onClose }: { inWindow?: boolean; onClose: () => void }) {
  const layout = useStudioStore((state) => state.layout)
  const setLayout = useStudioStore((state) => state.setLayout)
  const favorites = useStudioStore((state) => state.favorites)
  const recording = useRuntimeStore((state) => state.recording)
  const elapsed = useRuntimeStore((state) => state.recordElapsed)
  const screen = useRuntimeStore((state) => state.screen)
  const micMuted = useRuntimeStore((state) => state.micMuted)
  const timerRunning = useRuntimeStore((state) => state.timerRunning)
  const timerRemaining = useRuntimeStore((state) => state.timerRemaining)

  const favoriteReactions = REACTIONS.filter((reaction) => favorites.includes(reaction.id)).slice(0, 4)
  const isRecording = recording === 'recording'
  const isPaused = recording === 'paused'

  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-2xl border border-white/10 bg-ink-900/95 p-2.5 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.95)] backdrop-blur-2xl',
        inWindow && 'min-h-[calc(100vh-1rem)]',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'size-2 rounded-full',
              isRecording ? 'live-pulse bg-live-500' : isPaused ? 'bg-amber-400' : 'bg-ink-600',
            )}
          />
          <span className="text-[11px] font-semibold tracking-tight text-white">Boom Remote</span>
          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-ink-300">
            {formatDuration(elapsed)}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <span className="chip h-6 px-1.5 text-[9px]">{layout.layout.replace('-', ' ')}</span>
          <button
            type="button"
            className="flex size-6 items-center justify-center rounded-md text-ink-400 hover:bg-white/10 hover:text-white"
            onClick={onClose}
            aria-label="Close remote"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-1">
        {LAYOUTS.map((item) => {
          const Icon = LAYOUT_ICONS[item.id]
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setLayout({ layout: item.id })}
              aria-label={`Remote layout: ${item.label}`}
              aria-pressed={layout.layout === item.id}
              data-testid={`remote-layout-${item.id}`}
              className={cn(
                'flex h-8 items-center justify-center rounded-lg border transition',
                layout.layout === item.id
                  ? 'border-brand-400/50 bg-brand-500/25 text-white'
                  : 'border-white/[0.07] bg-white/[0.03] text-ink-400 hover:text-white',
              )}
            >
              <Icon className="size-3.5" />
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-4 gap-1">
        <button
          type="button"
          onClick={() => (isRecording || isPaused ? engine.pauseRecording() : void engine.record())}
          aria-label={isRecording ? 'Pause take' : 'Start take'}
          data-testid="remote-record"
          className={cn(
            'flex h-8 items-center justify-center gap-1 rounded-lg border text-[10px] font-medium transition',
            isRecording
              ? 'border-live-500/50 bg-live-500/20 text-live-200'
              : 'border-white/[0.07] bg-white/[0.03] text-ink-300 hover:text-white',
          )}
        >
          <Camera className="size-3.5" />
          REC
        </button>
        <button
          type="button"
          onClick={() => (isPaused ? engine.resumeRecording() : engine.pauseRecording())}
          aria-label="Toggle pause"
          className="flex h-8 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-ink-300 transition hover:text-white"
        >
          {isPaused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => void engine.stopRecording()}
          disabled={recording === 'idle'}
          aria-label="Stop take"
          className="flex h-8 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-ink-300 transition hover:text-white disabled:opacity-40"
        >
          <Square className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setLayout({ magnify: !layout.magnify })}
          aria-label="Toggle cinematic zoom"
          aria-pressed={layout.magnify}
          className={cn(
            'flex h-8 items-center justify-center rounded-lg border transition',
            layout.magnify
              ? 'border-brand-400/50 bg-brand-500/25 text-white'
              : 'border-white/[0.07] bg-white/[0.03] text-ink-300 hover:text-white',
          )}
        >
          <ZoomIn className="size-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1">
        <button
          type="button"
          onClick={() => (screen === 'live' ? engine.stopScreen() : void engine.startScreen())}
          aria-label="Toggle screen share"
          aria-pressed={screen === 'live'}
          className={cn(
            'flex h-8 items-center justify-center rounded-lg border transition',
            screen === 'live'
              ? 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200'
              : 'border-white/[0.07] bg-white/[0.03] text-ink-300 hover:text-white',
          )}
        >
          <MonitorUp className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setLayout({ camOff: !layout.camOff })}
          aria-label="Toggle cam-off poster"
          aria-pressed={layout.camOff}
          className={cn(
            'flex h-8 items-center justify-center rounded-lg border transition',
            layout.camOff
              ? 'border-amber-400/40 bg-amber-400/15 text-amber-200'
              : 'border-white/[0.07] bg-white/[0.03] text-ink-300 hover:text-white',
          )}
        >
          {layout.camOff ? <VideoOff className="size-3.5" /> : <Video className="size-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => engine.toggleMute()}
          aria-label="Toggle microphone mute"
          aria-pressed={micMuted}
          className={cn(
            'flex h-8 items-center justify-center rounded-lg border transition',
            micMuted
              ? 'border-live-500/40 bg-live-500/15 text-live-200'
              : 'border-white/[0.07] bg-white/[0.03] text-ink-300 hover:text-white',
          )}
        >
          {micMuted ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
        </button>
        <button
          type="button"
          onClick={toggleTimer}
          aria-label="Toggle timer"
          aria-pressed={timerRunning}
          className={cn(
            'flex h-8 items-center justify-center rounded-lg border transition',
            timerRunning
              ? 'border-brand-400/40 bg-brand-500/20 text-white'
              : 'border-white/[0.07] bg-white/[0.03] text-ink-300 hover:text-white',
          )}
        >
          <Timer className="size-3.5" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-1">
        <div className="flex flex-1 items-center gap-1">
          {favoriteReactions.length === 0 ? (
            <span className="text-[9.5px] text-ink-600">Star reactions to pin them here</span>
          ) : (
            favoriteReactions.map((reaction) => (
              <button
                key={reaction.id}
                type="button"
                onClick={() => engine.triggerReaction(reaction.id)}
                aria-label={`Remote reaction: ${reaction.label}`}
                data-testid={`remote-reaction-${reaction.id}`}
                className="flex h-7 flex-1 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-sm transition hover:border-white/20 active:scale-95"
              >
                {reaction.emoji}
              </button>
            ))
          )}
        </div>
        <div className="flex items-center gap-1">
          <span className="font-mono text-[10px] tabular-nums text-ink-400">{formatDuration(timerRemaining)}</span>
          <button
            type="button"
            onClick={extendTimer}
            aria-label="Extend timer one minute"
            className="flex size-7 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-ink-300 hover:text-white"
          >
            <Plus className="size-3" />
          </button>
        </div>
      </div>
    </div>
  )
}
