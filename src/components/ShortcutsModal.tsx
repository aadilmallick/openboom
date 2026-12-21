import { X } from 'lucide-react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { useRuntimeStore } from '../store/useRuntimeStore'

const SHORTCUTS: { keys: string[]; action: string }[] = [
  { keys: ['1', '6'], action: 'Switch layouts — Camera, PiP, Split, Overlay, Screen, Mobile' },
  { keys: ['Space'], action: 'Advance the cue sheet (next beat of the run of show)' },
  { keys: ['Shift', 'Space'], action: 'Pause / resume the take while recording' },
  { keys: ['←', '→'], action: 'Step back or forward through cues' },
  { keys: ['Z'], action: 'Arm cinematic zoom (click canvas to set the focus)' },
  { keys: ['Esc'], action: 'Ease out of zoom / close modal' },
  { keys: ['O'], action: 'Toggle the cam-off holding poster' },
  { keys: ['M'], action: 'Mute or unmute the microphone' },
  { keys: ['R'], action: 'Start recording, or stop the current take' },
  { keys: ['N'], action: 'Open or close the presenter notes window' },
  { keys: ['⌘Z'], action: 'Undo the last look, layout or cue change' },
  { keys: ['⇧⌘Z'], action: 'Redo' },
  { keys: ['P'], action: 'Open the Stage output window' },
  { keys: ['G'], action: 'Open the Go Live guide' },
  { keys: ['?'], action: 'Toggle this shortcuts sheet' },
]

export function ShortcutsModal() {
  const modal = useRuntimeStore((state) => state.modal)
  const setModal = useRuntimeStore((state) => state.setModal)
  const trapRef = useFocusTrap<HTMLDivElement>(modal === 'shortcuts')

  if (modal !== 'shortcuts') return null

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" data-testid="shortcuts-modal">
      <div className="modal-panel max-w-lg" ref={trapRef} tabIndex={-1}>
        <header className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Shortcuts</h2>
            <p className="text-[11px] text-ink-500">Chrome-scoped, so they work whenever the studio or remote is focused</p>
          </div>
          <button type="button" className="icon-btn" onClick={() => setModal('none')} aria-label="Close shortcuts">
            <X className="size-4" />
          </button>
        </header>
        <div className="divide-y divide-white/[0.05] px-5">
          {SHORTCUTS.map((shortcut) => (
            <div key={shortcut.action} className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-[11.5px] text-ink-300">{shortcut.action}</span>
              <span className="flex shrink-0 items-center gap-1">
                {shortcut.keys.map((key, index) => (
                  <span key={key} className="flex items-center gap-1">
                    <span className="kbd">{key}</span>
                    {index < shortcut.keys.length - 1 ? <span className="text-[9px] text-ink-600">/</span> : null}
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>
        <footer className="border-t border-white/[0.07] px-5 py-3 text-[10.5px] text-ink-500">
          OS-wide hotkeys need a native shell — wrap this same build in Electron later without touching the engine.
        </footer>
      </div>
    </div>
  )
}
