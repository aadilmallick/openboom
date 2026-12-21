import { useEffect } from 'react'
import { engine } from '../engine/StudioEngine'
import { stepCue, stopCueRun } from '../lib/cues'
import { toggleNotes } from '../lib/notes'
import { LAYOUTS } from '../lib/options'
import { useRuntimeStore } from '../store/useRuntimeStore'
import { useStudioStore } from '../store/useStudioStore'

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable ||
    target.getAttribute('role') === 'textbox'
  )
}

function isInteractiveControl(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return !!target.closest(
    'button, a[href], summary, input, select, textarea, [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role="radio"], [role="tab"], [role="menuitem"]',
  )
}

export function useShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return

      const studio = useStudioStore.getState()
      const runtime = useRuntimeStore.getState()
      const key = event.key

      if ((event.metaKey || event.ctrlKey) && key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) studio.redo()
        else studio.undo()
        return
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return

      if (key === 'Escape') {
        if (runtime.modal !== 'none') {
          runtime.setModal('none')
          return
        }
        if (studio.layout.magnify) {
          event.preventDefault()
          studio.setLayout({ magnify: false })
        }
        return
      }

      if (key === ' ' || key === 'Spacebar') {
        if (!event.shiftKey && isInteractiveControl(event.target)) return
        event.preventDefault()
        // Shift+Space always drives the take; Space drives the run of show.
        if (event.shiftKey) {
          toggleTake()
          return
        }
        if (stepCue(1)) return
        // Past the final cue, Space closes the run instead of falling back to the take.
        if (studio.cueIndex != null) {
          stopCueRun()
          return
        }
        toggleTake()
        return
      }

      if (key === 'ArrowRight') {
        event.preventDefault()
        stepCue(1)
        return
      }
      if (key === 'ArrowLeft') {
        event.preventDefault()
        stepCue(-1)
        return
      }

      if (key >= '1' && key <= '6') {
        const layout = LAYOUTS[Number(key) - 1]
        if (layout) {
          event.preventDefault()
          studio.setLayout({ layout: layout.id })
        }
        return
      }

      switch (key.toLowerCase()) {
        case 'z':
          event.preventDefault()
          studio.setLayout({ magnify: !studio.layout.magnify })
          break
        case 'o':
          event.preventDefault()
          studio.setLayout({ camOff: !studio.layout.camOff })
          break
        case 'm':
          event.preventDefault()
          engine.toggleMute()
          break
        case 'n':
          event.preventDefault()
          void toggleNotes()
          break
        case 'r':
          event.preventDefault()
          if (runtime.recording === 'idle') {
            void engine.record()
          } else if (runtime.recording === 'recording' || runtime.recording === 'paused') {
            void engine.stopRecording()
          }
          break
        case 'p':
          event.preventDefault()
          engine.openStage()
          break
        case 'g':
          event.preventDefault()
          runtime.setModal('golive')
          break
        case '?':
          event.preventDefault()
          runtime.setModal(runtime.modal === 'shortcuts' ? 'none' : 'shortcuts')
          break
        default:
          break
      }
    }

    const toggleTake = () => {
      const runtime = useRuntimeStore.getState()
      if (runtime.recording === 'recording') engine.pauseRecording()
      else if (runtime.recording === 'paused') engine.resumeRecording()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
