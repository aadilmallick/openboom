import {
  Camera,
  Columns2,
  Mic,
  MicOff,
  Monitor,
  MonitorUp,
  PictureInPicture2,
  Smartphone,
  SquareUser,
  Video,
  VideoOff,
  ZoomIn,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '../lib/format'
import { LAYOUTS } from '../lib/options'
import type { LayoutId } from '../types/studio'
import { engine } from '../engine/StudioEngine'
import { useRuntimeStore } from '../store/useRuntimeStore'
import { useStudioStore } from '../store/useStudioStore'

const LAYOUT_ICONS: Record<LayoutId, LucideIcon> = {
  'camera-only': Camera,
  pip: PictureInPicture2,
  'side-by-side': Columns2,
  'presenter-overlay': SquareUser,
  'screen-only': Monitor,
  'mobile-frame': Smartphone,
}

export function BottomDock() {
  const layout = useStudioStore((state) => state.layout)
  const setLayout = useStudioStore((state) => state.setLayout)
  const screen = useRuntimeStore((state) => state.screen)
  const mic = useRuntimeStore((state) => state.mic)
  const micMuted = useRuntimeStore((state) => state.micMuted)

  const toggleMute = () => {
    engine.toggleMute()
  }

  return (
    <div className="pointer-events-auto mx-auto mt-4 flex w-fit items-center gap-1 rounded-2xl border border-white/[0.08] bg-ink-850/85 p-1.5 shadow-[0_20px_60px_-24px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
      {LAYOUTS.map((item) => {
        const Icon = LAYOUT_ICONS[item.id]
        const active = layout.layout === item.id
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setLayout({ layout: item.id })}
            aria-label={`Layout: ${item.label}`}
            aria-pressed={active}
            data-testid={`layout-${item.id}`}
            data-active={active}
            title={`${item.hint} (${item.shortcut})`}
            className={cn(
              'group relative flex h-10 items-center gap-2 rounded-xl px-3 text-[11px] font-medium transition',
              active
                ? 'bg-brand-500/20 text-white ring-1 ring-inset ring-brand-400/40'
                : 'text-ink-400 hover:bg-white/[0.06] hover:text-ink-100',
            )}
          >
            <Icon className="size-4" />
            <span className="hidden lg:inline">{item.label}</span>
          </button>
        )
      })}

      <span className="mx-1 h-6 w-px bg-white/[0.08]" />

      <DockButton
        label={layout.magnify ? 'Disable cinematic zoom' : 'Enable cinematic zoom'}
        active={layout.magnify}
        onClick={() => setLayout({ magnify: !layout.magnify })}
        testId="dock-zoom"
      >
        <ZoomIn className="size-4" />
      </DockButton>

      <DockButton
        label={screen === 'live' ? 'Stop sharing screen' : 'Share screen'}
        active={screen === 'live'}
        onClick={() => (screen === 'live' ? engine.stopScreen() : void engine.startScreen())}
        testId="dock-share"
      >
        <MonitorUp className="size-4" />
      </DockButton>

      <DockButton
        label={layout.camOff ? 'Turn camera slot on' : 'Show cam-off poster'}
        active={layout.camOff}
        onClick={() => setLayout({ camOff: !layout.camOff })}
        testId="dock-camoff"
      >
        {layout.camOff ? <VideoOff className="size-4" /> : <Video className="size-4" />}
      </DockButton>

      <DockButton
        label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
        active={micMuted}
        onClick={toggleMute}
        testId="dock-mute"
      >
        {micMuted ? <MicOff className="size-4" /> : <Mic className="size-4" />}
      </DockButton>

      <span
        className={cn(
          'ml-1 mr-1 size-1.5 rounded-full',
          mic === 'live' && !micMuted ? 'bg-emerald-400' : mic === 'error' ? 'bg-live-500' : 'bg-ink-600',
        )}
        title={mic === 'live' ? 'Microphone live' : 'Microphone idle'}
      />
    </div>
  )
}

function DockButton({
  children,
  label,
  active,
  onClick,
  testId,
}: {
  children: React.ReactNode
  label: string
  active: boolean
  onClick: () => void
  testId: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      data-active={active}
      data-testid={testId}
      title={label}
      className={cn(
        'flex h-10 w-10 items-center justify-center rounded-xl transition',
        active
          ? 'bg-brand-500/20 text-white ring-1 ring-inset ring-brand-400/40'
          : 'text-ink-400 hover:bg-white/[0.06] hover:text-ink-100',
      )}
    >
      {children}
    </button>
  )
}
