import { Cpu, HardDrive, Info, MonitorUp } from 'lucide-react'
import { cn, formatBytes } from '../lib/format'
import { engine } from '../engine/StudioEngine'
import { useRuntimeStore } from '../store/useRuntimeStore'

export function StatusBar() {
  const screen = useRuntimeStore((state) => state.screen)
  const renderMode = useRuntimeStore((state) => state.renderMode)
  const fps = useRuntimeStore((state) => state.fps)
  const storage = useRuntimeStore((state) => state.storage)
  const recording = useRuntimeStore((state) => state.recording)

  const usedPct = storage.quota > 0 ? Math.min(100, (storage.usage / storage.quota) * 100) : 0

  return (
    <div className="mt-3 flex shrink-0 flex-wrap items-center gap-3 px-5 pb-4">
      <div className="flex min-w-0 flex-1 items-center gap-2 text-[10.5px] text-ink-500">
        {screen === 'live' ? (
          <>
            <MonitorUp className="size-3.5 shrink-0 text-brand-300" />
            <span className="truncate text-ink-400">
              Screen sharing — on macOS tick <span className="text-ink-200">“Share system audio”</span> in the picker to
              record call audio.
            </span>
          </>
        ) : (
          <>
            <Info className="size-3.5 shrink-0" />
            <span className="truncate">
              Nothing leaves this Mac. Takes stream to OPFS, exports go straight to your disk.
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-2">
        <span
          className={cn(
            'flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[10px] text-ink-400',
            recording !== 'idle' && 'border-brand-400/30 text-brand-200',
          )}
          title={renderMode === 'worker' ? 'Fixed-rate worker clock keeps frames flowing in the background' : 'Idle preview uses requestAnimationFrame'}
        >
          <Cpu className="size-3" />
          {renderMode === 'worker' ? 'Worker clock' : 'Green room'}
        </span>

        <div className="seg" role="group" aria-label="Frame rate">
          {[30, 60].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={fps === value}
              data-active={fps === value}
              data-testid={`fps-${value}`}
              onClick={() => engine.setFps(value as 30 | 60)}
              className="seg-item px-2 py-1 font-mono text-[10px]"
            >
              {value}
            </button>
          ))}
        </div>

        <span
          className="flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-1 font-mono text-[10px] text-ink-400"
          title="Local storage used by OpenBoom"
          data-testid="storage-usage"
        >
          <HardDrive className="size-3" />
          {formatBytes(storage.usage)}
          <span className="relative h-1 w-8 overflow-hidden rounded-full bg-white/10">
            <span
              className="absolute inset-y-0 left-0 rounded-full bg-brand-400"
              style={{ width: `${Math.max(2, usedPct)}%` }}
            />
          </span>
        </span>
      </div>
    </div>
  )
}
