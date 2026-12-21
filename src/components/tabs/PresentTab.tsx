import { Cpu, LayoutTemplate, MonitorUp, Radio, RefreshCw, Square, ZoomIn } from 'lucide-react'
import { engine } from '../../engine/StudioEngine'
import { LAYOUTS, PIP_CORNERS, PIP_SHAPES, PIP_SIZES, SPLIT_RATIOS } from '../../lib/options'
import { cn } from '../../lib/format'
import type { LayoutId, SplitRatio } from '../../types/studio'
import { useRuntimeStore } from '../../store/useRuntimeStore'
import { useStudioStore } from '../../store/useStudioStore'
import { Chip, Section, Segmented, Slider, Toggle } from '../ui'

export function PresentTab() {
  const layout = useStudioStore((state) => state.layout)
  const setLayout = useStudioStore((state) => state.setLayout)
  const screen = useRuntimeStore((state) => state.screen)
  const stageOpen = useRuntimeStore((state) => state.stageOpen)
  const offThread = useRuntimeStore((state) => state.offThread)
  const setModal = useRuntimeStore((state) => state.setModal)

  return (
    <div className="space-y-7">
      <Section
        title="Layouts"
        icon={<LayoutTemplate className="size-3.5" />}
        action={<span className="text-[10px] text-ink-500">Keys 1–6</span>}
      >
        <div className="grid grid-cols-2 gap-2">
          {LAYOUTS.map((item) => {
            const active = layout.layout === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setLayout({ layout: item.id })}
                aria-pressed={active}
                aria-label={`Layout card: ${item.label}`}
                data-testid={`present-layout-${item.id}`}
                className={cn(
                  'rounded-xl border p-2 text-left transition',
                  active
                    ? 'border-brand-400/70 bg-brand-500/10 ring-2 ring-brand-500/20'
                    : 'border-white/10 bg-white/[0.02] hover:border-white/25',
                )}
              >
                <MiniLayout id={item.id} accent={layout.camOff ? '#94a3b8' : '#818CF8'} />
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-ink-100">{item.label}</span>
                  <span className="kbd">{item.shortcut}</span>
                </div>
                <p className="mt-0.5 text-[10px] leading-snug text-ink-500">{item.hint}</p>
              </button>
            )
          })}
        </div>
      </Section>

      <Section title="Picture in picture" icon={<LayoutTemplate className="size-3.5" />}>
        <div>
          <span className="label mb-1.5 block">Corner</span>
          <Segmented
            label="PiP corner"
            testId="pip-corner"
            options={PIP_CORNERS.map((corner) => ({ id: corner.id, label: corner.label.replace('Top ', 'T').replace('Bottom ', 'B') }))}
            value={layout.pipCorner}
            onChange={(pipCorner) => setLayout({ pipCorner, layout: 'pip' })}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <span className="label mb-1.5 block">Size</span>
            <Segmented
              label="PiP size"
              options={PIP_SIZES.map((size) => ({ id: size.id, label: size.label }))}
              value={layout.pipSize}
              onChange={(pipSize) => setLayout({ pipSize, layout: 'pip' })}
            />
          </div>
          <div>
            <span className="label mb-1.5 block">Shape</span>
            <Segmented
              label="PiP shape"
              options={PIP_SHAPES.map((shape) => ({ id: shape.id, label: shape.label }))}
              value={layout.pipShape}
              onChange={(pipShape) => setLayout({ pipShape, layout: 'pip' })}
            />
          </div>
        </div>
        <div>
          <span className="label mb-1.5 block">Split ratio</span>
          <Segmented
            label="Split ratio"
            options={SPLIT_RATIOS.map((ratio) => ({ id: ratio.id, label: ratio.label }))}
            value={layout.split}
            onChange={(split) => setLayout({ split: split as SplitRatio, layout: 'side-by-side' })}
          />
        </div>
        <Toggle
          label="Pad the screen layer"
          hint="Rounded screen edges over your branded backdrop"
          checked={layout.screenPadding}
          onChange={(screenPadding) => setLayout({ screenPadding })}
          testId="screen-padding"
        />
      </Section>

      <Section
        title="Screen capture"
        icon={<MonitorUp className="size-3.5" />}
        action={
          screen === 'live' ? <Chip tone="ok">Sharing</Chip> : screen === 'starting' ? <Chip tone="brand">Picking…</Chip> : <Chip>Idle</Chip>
        }
      >
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void engine.startScreen()}
            data-testid="share-screen"
          >
            <MonitorUp className="size-3.5" />
            {screen === 'live' ? 'Share again' : 'Share screen'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void engine.swapScreen()}
            disabled={screen !== 'live'}
            data-testid="swap-screen"
          >
            <RefreshCw className="size-3.5" />
            Swap
          </button>
        </div>
        <button
          type="button"
          className="btn btn-sm w-full"
          onClick={() => engine.stopScreen()}
          disabled={screen !== 'live'}
        >
          <Square className="size-3" />
          Stop sharing
        </button>
        <p className="text-[10.5px] leading-relaxed text-ink-500">
          Chrome on macOS 14.2+ can capture system audio — tick “Share system audio” in the picker. Sharing a single
          window keeps the layout sharp.
        </p>
      </Section>

      <Section
        title="Cinematic zoom"
        icon={<ZoomIn className="size-3.5" />}
        action={
          <button
            type="button"
            className={cn('btn btn-sm', layout.magnify && 'btn-primary')}
            onClick={() => setLayout({ magnify: !layout.magnify })}
            aria-pressed={layout.magnify}
            data-testid="zoom-toggle"
          >
            {layout.magnify ? 'Armed' : 'Arm'}
          </button>
        }
      >
        <Slider
          label="Magnification"
          value={layout.zoomLevel}
          min={1.5}
          max={3}
          step={0.1}
          onChange={(zoomLevel) => setLayout({ zoomLevel })}
          format={(value) => `${value.toFixed(1)}×`}
          testId="zoom-slider"
        />
        <p className="text-[10.5px] leading-relaxed text-ink-500">
          With zoom armed, click the canvas to focus, anywhere. Press <span className="kbd">Z</span> to toggle and{' '}
          <span className="kbd">Esc</span> to ease back out.
        </p>
      </Section>

      <Section
        title="Stage output"
        icon={<Radio className="size-3.5" />}
        action={stageOpen ? <Chip tone="ok">Open</Chip> : <Chip>Closed</Chip>}
      >
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => engine.openStage()}
            data-testid="open-stage"
          >
            <Radio className="size-3.5" />
            Open stage
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => engine.closeStage()}
            disabled={!stageOpen}
          >
            <Square className="size-3" />
            Close
          </button>
        </div>
        <button type="button" className="btn btn-sm btn-primary w-full" onClick={() => setModal('golive')}>
          <Radio className="size-3.5" />
          Go Live guide
        </button>
      </Section>

      <Section title="Performance" icon={<Cpu className="size-3.5" />}>
        <Toggle
          label="Off-thread compositing"
          hint="Runs the compositor in a worker against an OffscreenCanvas; falls back automatically if it stalls."
          checked={offThread}
          onChange={(enabled) => engine.setOffThread(enabled)}
          testId="offthread-toggle"
        />
        <p className="text-[10.5px] leading-relaxed text-ink-500">
          Keeps the main thread free for React and the recorder. Recording and the Stage window still read the same
          1080p canvas, so takes keep the frame-accurate clock.
        </p>
      </Section>
    </div>
  )
}

function MiniLayout({ id, accent }: { id: LayoutId; accent: string }) {
  return (
    <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-md bg-ink-950 p-1">
      {id === 'camera-only' ? <div className="h-full w-full rounded-sm" style={{ background: `linear-gradient(135deg, ${accent}55, #0b1020)` }} /> : null}
      {id === 'pip' ? (
        <>
          <div className="h-full w-full rounded-sm bg-white/[0.09]" />
          <div className="absolute bottom-1.5 right-1.5 size-4 rounded-[3px] border" style={{ background: `${accent}88`, borderColor: accent }} />
        </>
      ) : null}
      {id === 'side-by-side' ? (
        <div className="flex h-full w-full gap-1">
          <div className="h-full w-[68%] rounded-sm bg-white/[0.09]" />
          <div className="h-full flex-1 rounded-sm" style={{ background: `${accent}55` }} />
        </div>
      ) : null}
      {id === 'presenter-overlay' ? (
        <>
          <div className="h-full w-full rounded-sm bg-white/[0.09]" />
          <div className="absolute -bottom-1 right-2 size-8 rounded-full" style={{ background: `${accent}aa` }} />
        </>
      ) : null}
      {id === 'screen-only' ? <div className="m-1 h-[calc(100%-8px)] w-[calc(100%-8px)] rounded-sm bg-white/[0.12]" /> : null}
      {id === 'mobile-frame' ? (
        <>
          <div className="h-full w-[42%] rounded-sm" style={{ background: `${accent}44` }} />
          <div className="absolute right-2 h-[86%] w-[30%] rounded-[5px] border-2 border-white/25 bg-white/[0.08]" />
        </>
      ) : null}
    </div>
  )
}
