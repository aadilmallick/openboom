import { uid } from './format'
import { useRuntimeStore } from '../store/useRuntimeStore'
import { useStudioStore } from '../store/useStudioStore'
import type { Cue } from '../types/studio'

/** Snapshots the current presentation state into a reusable cue. */
export function captureCue(label: string): Cue {
  const { layout, timer } = useStudioStore.getState()
  return {
    id: uid('cue'),
    label,
    notes: '',
    layout: layout.layout,
    magnify: layout.magnify,
    zoomLevel: layout.zoomLevel,
    zoomX: layout.zoomX,
    zoomY: layout.zoomY,
    camOff: layout.camOff,
    timer: 'none',
    timerSeconds: timer.durationSec,
  }
}

export function applyCue(cue: Cue): void {
  useStudioStore.getState().setLayout({
    layout: cue.layout,
    magnify: cue.magnify,
    zoomLevel: cue.zoomLevel,
    zoomX: cue.zoomX,
    zoomY: cue.zoomY,
    camOff: cue.camOff,
  })

  if (cue.timer === 'none') return
  const runtime = useRuntimeStore.getState()
  const mode = useStudioStore.getState().timer.mode
  if (cue.timer === 'start') {
    if (mode === 'countdown' && runtime.timerRemaining <= 0.05) runtime.setTimerRemaining(cue.timerSeconds)
    runtime.setTimerRunning(true)
  } else if (cue.timer === 'pause') {
    runtime.setTimerRunning(false)
  } else {
    runtime.setTimerRunning(false)
    runtime.setTimerRemaining(mode === 'countdown' ? cue.timerSeconds : 0)
  }
}

export function goToCue(index: number): void {
  const { cues, setCueIndex } = useStudioStore.getState()
  const cue = cues[index]
  if (!cue) return
  applyCue(cue)
  setCueIndex(index)
}

/** Returns false when the run is already at the first/last cue. */
export function stepCue(direction: 1 | -1): boolean {
  const { cues, cueIndex } = useStudioStore.getState()
  if (cues.length === 0) return false
  const base = cueIndex ?? (direction === 1 ? -1 : cues.length)
  const next = base + direction
  if (next < 0 || next >= cues.length) return false
  goToCue(next)
  return true
}

export function stopCueRun(): void {
  useStudioStore.getState().setCueIndex(null)
}
