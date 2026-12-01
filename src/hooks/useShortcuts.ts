import { useEffect } from 'react'
import { engine } from '../engine/StudioEngine'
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

export function useShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (isTypingTarget(event.target)) return

      const studio = useStudioStore.getState()
      const runtime = useRuntimeStore.getState()
      const key = event.key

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
        case 'r':
          event.preventDefault()
          if (runtime.recording === 'idle') {
            void engine.record()
          } else if (runtime.recording === 'recording' || runtime.recording === 'paused') {
            void engine.stopRecording()
          }
          break
        case ' ':
          if (runtime.recording === 'recording' || runtime.recording === 'paused') {
            event.preventDefault()
            if (runtime.recording === 'recording') engine.pauseRecording()
            else engine.resumeRecording()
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

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
