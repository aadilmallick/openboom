import { Camera, ChevronRight, LayoutTemplate, ListOrdered, Palette, Sparkles, Timer } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '../lib/format'
import type { TabId } from '../types/studio'
import { useRuntimeStore } from '../store/useRuntimeStore'
import { VideoTab } from './tabs/VideoTab'
import { ThemesTab } from './tabs/ThemesTab'
import { PresentTab } from './tabs/PresentTab'
import { ReactTab } from './tabs/ReactTab'
import { TimerTab } from './tabs/TimerTab'
import { CuesTab } from './CuesTab'

const TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: 'video', label: 'Video', icon: Camera },
  { id: 'themes', label: 'Themes', icon: Palette },
  { id: 'present', label: 'Present', icon: LayoutTemplate },
  { id: 'react', label: 'React', icon: Sparkles },
  { id: 'timer', label: 'Timer', icon: Timer },
  { id: 'cues', label: 'Cues', icon: ListOrdered },
]

export function InspectorPanel() {
  const inspectorOpen = useRuntimeStore((state) => state.inspectorOpen)
  const tab = useRuntimeStore((state) => state.tab)
  const setTab = useRuntimeStore((state) => state.setTab)
  const setInspectorOpen = useRuntimeStore((state) => state.setInspectorOpen)

  if (!inspectorOpen) {
    return (
      <aside className="hidden w-12 shrink-0 flex-col items-center gap-2 border-l border-white/[0.06] bg-ink-950/40 py-3 lg:flex">
        {TABS.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id)
                setInspectorOpen(true)
              }}
              className="icon-btn"
              aria-label={`Open ${item.label} tab`}
              title={item.label}
            >
              <Icon className="size-4" />
            </button>
          )
        })}
      </aside>
    )
  }

  return (
    <aside
      className="flex w-[352px] shrink-0 flex-col border-l border-white/[0.06] bg-ink-950/50"
      data-testid="inspector"
    >
      <div className="flex items-center gap-1 border-b border-white/[0.06] px-2.5 py-2">
        {TABS.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              data-testid={`tab-${item.id}`}
              data-active={tab === item.id}
              aria-pressed={tab === item.id}
              className="tab-btn flex-1"
            >
              <Icon className="size-4" />
              {item.label}
            </button>
          )
        })}
        <button
          type="button"
          className="ml-1 hidden size-7 items-center justify-center rounded-lg text-ink-500 transition hover:bg-white/[0.06] hover:text-ink-200 xl:flex"
          onClick={() => setInspectorOpen(false)}
          aria-label="Collapse inspector"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      <div className="scroll-area flex-1 px-4 py-4">
        <div className={cn(tab === 'video' ? 'block' : 'hidden')} data-panel="video">
          <VideoTab />
        </div>
        <div className={cn(tab === 'themes' ? 'block' : 'hidden')} data-panel="themes">
          <ThemesTab />
        </div>
        <div className={cn(tab === 'present' ? 'block' : 'hidden')} data-panel="present">
          <PresentTab />
        </div>
        <div className={cn(tab === 'react' ? 'block' : 'hidden')} data-panel="react">
          <ReactTab />
        </div>
        <div className={cn(tab === 'timer' ? 'block' : 'hidden')} data-panel="timer">
          <TimerTab />
        </div>
        <div className={cn(tab === 'cues' ? 'block' : 'hidden')} data-panel="cues">
          <CuesTab />
        </div>
      </div>

      <div className="border-t border-white/[0.06] px-4 py-2.5 text-[10px] text-ink-500">
        Press <span className="kbd">?</span> for shortcuts · everything saves locally
      </div>
    </aside>
  )
}
