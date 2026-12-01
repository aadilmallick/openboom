import { useEffect, useRef, useState } from 'react'
import { Crosshair, Layers, ScanLine } from 'lucide-react'
import { cn } from '../lib/format'
import { LAYOUTS } from '../lib/options'
import { engine } from '../engine/StudioEngine'
import { useRuntimeStore } from '../store/useRuntimeStore'
import { useStudioStore } from '../store/useStudioStore'

export function CanvasStage() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [focus, setFocus] = useState<{ x: number; y: number } | null>(null)
  const layout = useStudioStore((state) => state.layout)
  const setLayout = useStudioStore((state) => state.setLayout)
  const recording = useRuntimeStore((state) => state.recording)
  const fps = useRuntimeStore((state) => state.fps)
  const camera = useRuntimeStore((state) => state.camera)
  const screen = useRuntimeStore((state) => state.screen)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    engine.mount(container)
    return () => engine.unmount()
  }, [])

  const meta = LAYOUTS.find((item) => item.id === layout.layout) ?? LAYOUTS[0]

  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!layout.magnify) return
    const rect = event.currentTarget.getBoundingClientRect()
    const nx = Math.min(0.95, Math.max(0.05, (event.clientX - rect.left) / rect.width))
    const ny = Math.min(0.95, Math.max(0.05, (event.clientY - rect.top) / rect.height))
    setFocus({ x: nx, y: ny })
    setLayout({ zoomX: nx, zoomY: ny })
  }

  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center px-5 pt-5">
      <div
        className={cn(
          'stage-shell relative aspect-video w-full overflow-hidden rounded-[22px] canvas-glow',
          layout.magnify && 'cursor-crosshair',
        )}
        style={{ maxWidth: 'min(100%, calc((100vh - 220px) * 1.7778))' }}
        data-testid="stage"
        data-layout={layout.layout}
        data-magnify={layout.magnify}
        data-zoom={layout.magnify ? layout.zoomLevel : 1}
        data-focal={`${layout.zoomX.toFixed(3)},${layout.zoomY.toFixed(3)}`}
        data-camoff={layout.camOff}
        data-recording={recording}
        data-fps={fps}
        onClick={handleClick}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setLayout({ magnify: false })
        }}
        role="presentation"
      >
        <div ref={containerRef} className="h-full w-full" />

        <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2">
          <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/45 px-2.5 py-1 text-[10px] font-medium text-white/85 backdrop-blur">
            <Layers className="size-3" />
            {meta.label}
          </span>
          <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/45 px-2.5 py-1 text-[10px] font-medium text-white/60 backdrop-blur">
            <ScanLine className="size-3" />
            1920 × 1080 · {fps} fps
          </span>
        </div>

        <div className="pointer-events-none absolute right-4 top-4 flex items-center gap-2">
          {layout.camOff ? (
            <span className="rounded-full border border-amber-400/30 bg-amber-400/15 px-2.5 py-1 text-[10px] font-medium text-amber-200 backdrop-blur">
              Cam-off poster
            </span>
          ) : camera === 'live' ? (
            <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-medium text-emerald-200 backdrop-blur">
              Camera live
            </span>
          ) : (
            <span className="rounded-full border border-white/10 bg-black/45 px-2.5 py-1 text-[10px] font-medium text-white/60 backdrop-blur">
              No camera
            </span>
          )}
          {screen === 'live' ? (
            <span className="rounded-full border border-brand-400/30 bg-brand-500/20 px-2.5 py-1 text-[10px] font-medium text-brand-100 backdrop-blur">
              Screen shared
            </span>
          ) : null}
          {layout.magnify ? (
            <span className="rounded-full border border-brand-400/40 bg-brand-500/25 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur">
              {layout.zoomLevel.toFixed(1)}× magnify
            </span>
          ) : null}
        </div>

        {layout.magnify ? (
          <div className="pointer-events-none absolute inset-x-0 top-16 flex justify-center">
            <span className="flex items-center gap-2 rounded-full border border-white/15 bg-black/60 px-3 py-1.5 text-[11px] text-white/85 backdrop-blur">
              <Crosshair className="size-3.5" />
              Click the canvas to set the zoom focus · press Esc to zoom out
            </span>
          </div>
        ) : null}

        {focus && layout.magnify ? (
          <span
            className="pointer-events-none absolute size-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand-300/80 shadow-[0_0_0_6px_rgba(129,140,248,0.18)]"
            style={{ left: `${focus.x * 100}%`, top: `${focus.y * 100}%` }}
          />
        ) : null}
      </div>
    </div>
  )
}
