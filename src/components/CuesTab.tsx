import { ChevronDown, ChevronUp, ListOrdered, Play, Plus, Square, StickyNote, Trash2 } from 'lucide-react'
import { cn } from '../lib/format'
import { captureCue, goToCue, stopCueRun } from '../lib/cues'
import { toggleNotes } from '../lib/notes'
import { useRuntimeStore } from '../store/useRuntimeStore'
import { useStudioStore } from '../store/useStudioStore'
import type { CueTimerAction } from '../types/studio'
import { EmptyState, Section } from './ui'

const TIMER_ACTIONS: { id: CueTimerAction; label: string }[] = [
  { id: 'none', label: 'No timer' },
  { id: 'start', label: 'Start timer' },
  { id: 'pause', label: 'Pause timer' },
  { id: 'reset', label: 'Reset timer' },
]

export function CuesTab() {
  const cues = useStudioStore((state) => state.cues)
  const cueIndex = useStudioStore((state) => state.cueIndex)
  const addCue = useStudioStore((state) => state.addCue)
  const updateCue = useStudioStore((state) => state.updateCue)
  const removeCue = useStudioStore((state) => state.removeCue)
  const moveCue = useStudioStore((state) => state.moveCue)
  const notesOpen = useRuntimeStore((state) => state.notesOpen)

  return (
    <div className="space-y-7">
      <Section
        title="Run of show"
        icon={<ListOrdered className="size-3.5" />}
        action={<span className="text-[10px] text-ink-500">{cues.length} cues</span>}
      >
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-sm btn-primary flex-1"
            onClick={() => addCue(captureCue(`Cue ${cues.length + 1}`))}
            data-testid="cue-add"
          >
            <Plus className="size-3.5" />
            Capture current
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => (cueIndex == null ? goToCue(0) : stopCueRun())}
            data-testid="cue-run"
          >
            {cueIndex == null ? <Play className="size-3.5" /> : <Square className="size-3" />}
            {cueIndex == null ? 'Start' : 'End'}
          </button>
        </div>
        <p className="text-[10.5px] leading-relaxed text-ink-500">
          Space advances the run. <span className="kbd">Shift</span> + <span className="kbd">Space</span> still pauses a
          take.
        </p>

        {cues.length === 0 ? (
          <EmptyState
            icon={<ListOrdered className="size-4" />}
            title="No cues yet"
            body="Set up the frame you want — layout, zoom, camera slot — then capture it as a cue."
          />
        ) : (
          <ol className="space-y-2">
            {cues.map((cue, index) => (
              <li
                key={cue.id}
                data-testid={`cue-${index}`}
                data-active={cueIndex === index}
                className={cn(
                  'rounded-xl border p-2.5',
                  cueIndex === index
                    ? 'border-brand-400/60 bg-brand-500/10'
                    : 'border-white/[0.07] bg-white/[0.02]',
                )}
              >
                <div className="flex items-center gap-1.5">
                  <span className="kbd shrink-0">{index + 1}</span>
                  <input
                    className="field min-w-0 flex-1 px-2 py-1 text-[11.5px]"
                    value={cue.label}
                    aria-label={`Cue ${index + 1} label`}
                    data-testid={`cue-label-${index}`}
                    onChange={(event) => updateCue(cue.id, { label: event.target.value })}
                  />
                  <button
                    type="button"
                    className="icon-btn size-7 shrink-0"
                    onClick={() => goToCue(index)}
                    aria-label={`Go to cue ${index + 1}`}
                    data-testid={`cue-go-${index}`}
                  >
                    <Play className="size-3" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn size-7 shrink-0"
                    onClick={() => moveCue(cue.id, -1)}
                    aria-label={`Move cue ${index + 1} up`}
                  >
                    <ChevronUp className="size-3" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn size-7 shrink-0"
                    onClick={() => moveCue(cue.id, 1)}
                    aria-label={`Move cue ${index + 1} down`}
                  >
                    <ChevronDown className="size-3" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn size-7 shrink-0 hover:text-live-400"
                    onClick={() => removeCue(cue.id)}
                    aria-label={`Delete cue ${index + 1}`}
                    data-testid={`cue-remove-${index}`}
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-ink-500">
                  <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono">{cue.layout}</span>
                  {cue.magnify ? <span>{cue.zoomLevel.toFixed(1)}× zoom</span> : null}
                  {cue.camOff ? <span>cam off</span> : null}
                  <select
                    className="rounded-md border border-white/10 bg-ink-900 px-1.5 py-0.5 text-[10px] text-ink-300"
                    value={cue.timer}
                    aria-label={`Cue ${index + 1} timer action`}
                    onChange={(event) => updateCue(cue.id, { timer: event.target.value as CueTimerAction })}
                  >
                    {TIMER_ACTIONS.map((action) => (
                      <option key={action.id} value={action.id}>
                        {action.label}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  className="field mt-1.5 min-h-[46px] resize-y px-2 py-1.5 text-[11px] leading-snug"
                  value={cue.notes}
                  rows={2}
                  placeholder="What to say on this beat…"
                  aria-label={`Cue ${index + 1} notes`}
                  data-testid={`cue-notes-${index}`}
                  onChange={(event) => updateCue(cue.id, { notes: event.target.value })}
                />
              </li>
            ))}
          </ol>
        )}
      </Section>

      <Section title="Presenter notes" icon={<StickyNote className="size-3.5" />}>
        <button
          type="button"
          className="btn btn-sm w-full"
          onClick={() => void toggleNotes()}
          data-testid="notes-toggle"
        >
          <StickyNote className="size-3.5" />
          {notesOpen ? 'Close notes' : 'Open notes window'}
        </button>
        <p className="text-[10.5px] leading-relaxed text-ink-500">
          Opens on your second display when Chrome grants window placement, otherwise it appears beside the studio.
          Press <span className="kbd">N</span> any time.
        </p>
      </Section>
    </div>
  )
}
