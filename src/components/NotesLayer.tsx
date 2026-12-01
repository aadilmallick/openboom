import { createPortal } from 'react-dom'
import { Timer, X } from 'lucide-react'
import { cn, formatDuration } from '../lib/format'
import { closeNotes } from '../lib/notes'
import { useRuntimeStore } from '../store/useRuntimeStore'
import { useStudioStore } from '../store/useStudioStore'

export function NotesLayer() {
  const open = useRuntimeStore((state) => state.notesOpen)
  const notesWindow = useRuntimeStore((state) => state.notesWindow)
  if (!open) return null

  const content = <NotesContent />

  if (notesWindow && !notesWindow.closed) {
    return createPortal(<div className="h-screen overflow-hidden">{content}</div>, notesWindow.document.body)
  }

  return createPortal(
    <aside
      className="fixed bottom-24 right-4 top-24 z-40 w-[340px] overflow-hidden rounded-2xl border border-white/10 bg-ink-950/95 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.95)] backdrop-blur-xl"
      data-testid="notes-drawer"
      aria-label="Presenter notes"
    >
      {content}
    </aside>,
    document.body,
  )
}

function NotesContent() {
  const cues = useStudioStore((state) => state.cues)
  const cueIndex = useStudioStore((state) => state.cueIndex)
  const theme = useStudioStore((state) => state.theme)
  const remaining = useRuntimeStore((state) => state.timerRemaining)
  const running = useRuntimeStore((state) => state.timerRunning)

  // Before the run starts the prompter shows the opening beat, so it is never empty.
  const activeIndex = cueIndex ?? (cues.length > 0 ? 0 : null)
  const current = activeIndex != null ? cues[activeIndex] : undefined
  const next = activeIndex != null ? cues[activeIndex + 1] : undefined

  return (
    <div className="flex h-full flex-col bg-ink-950 text-ink-200">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-400">Presenter notes</p>
          <p className="truncate text-[10px] text-ink-600">{theme.name}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={cn(
              'flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px]',
              running ? 'border-brand-400/40 text-brand-200' : 'border-white/10 text-ink-400',
            )}
            data-testid="notes-timer"
          >
            <Timer className="size-3" />
            {formatDuration(remaining)}
          </span>
          <button
            type="button"
            className="icon-btn size-7"
            onClick={closeNotes}
            aria-label="Close notes"
            data-testid="notes-close"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </header>

      <div className="scroll-area flex-1 space-y-4 px-4 py-4">
        <section>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-300">
            {current
              ? cueIndex != null
                ? `Cue ${(activeIndex ?? 0) + 1} of ${cues.length} · ${current.label}`
                : `Opening · ${current.label}`
              : 'No cue running'}
          </p>
          <p
            className={cn(
              'mt-2 whitespace-pre-wrap text-[15px] leading-relaxed',
              current?.notes ? 'text-ink-100' : 'text-ink-500',
            )}
            data-testid="notes-body"
          >
            {current?.notes || 'Add notes to a cue to see them here.'}
          </p>
        </section>

        {next ? (
          <section className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-ink-500">Up next</p>
            <p className="mt-1 text-[11.5px] font-medium text-ink-200">{next.label}</p>
            {next.notes ? <p className="mt-1 line-clamp-3 text-[10.5px] text-ink-500">{next.notes}</p> : null}
          </section>
        ) : null}

        {cues.length > 0 ? (
          <section>
            <p className="mb-1.5 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-ink-500">Run of show</p>
            <ol className="space-y-1">
              {cues.map((cue, index) => (
                <li
                  key={cue.id}
                  className={cn(
                    'flex items-center gap-2 rounded-lg px-2 py-1 text-[11px]',
                    activeIndex === index ? 'bg-brand-500/20 text-white' : 'text-ink-400',
                  )}
                >
                  <span className="font-mono text-[10px] text-ink-600">{index + 1}</span>
                  <span className="truncate">{cue.label}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>
    </div>
  )
}
