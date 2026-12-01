import { useEffect } from 'react'
import { useRuntimeStore } from '../store/useRuntimeStore'
import { useStudioStore } from '../store/useStudioStore'

export function useTimerTicker(): void {
  const running = useRuntimeStore((state) => state.timerRunning)
  const mode = useStudioStore((state) => state.timer.mode)

  useEffect(() => {
    if (!running) return
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      const delta = (now - last) / 1000
      last = now
      const runtime = useRuntimeStore.getState()
      if (!runtime.timerRunning) return
      if (mode === 'countdown') {
        const next = Math.max(0, runtime.timerRemaining - delta)
        runtime.setTimerRemaining(next)
        if (next <= 0) runtime.setTimerRunning(false)
      } else {
        runtime.setTimerRemaining(runtime.timerRemaining + delta)
      }
    }, 200)
    return () => window.clearInterval(id)
  }, [running, mode])
}

export function toggleTimer(): void {
  const runtime = useRuntimeStore.getState()
  const studio = useStudioStore.getState()
  if (runtime.timerRunning) {
    runtime.setTimerRunning(false)
    return
  }
  if (studio.timer.mode === 'countdown' && runtime.timerRemaining <= 0.05) {
    runtime.setTimerRemaining(studio.timer.durationSec)
  }
  runtime.setTimerRunning(true)
}

export function resetTimer(): void {
  const runtime = useRuntimeStore.getState()
  const studio = useStudioStore.getState()
  runtime.setTimerRunning(false)
  runtime.setTimerRemaining(studio.timer.mode === 'countdown' ? studio.timer.durationSec : 0)
}

export function extendTimer(): void {
  const runtime = useRuntimeStore.getState()
  const studio = useStudioStore.getState()
  if (studio.timer.mode !== 'countdown') return
  runtime.setTimerRemaining(runtime.timerRemaining + 60)
}

export function syncTimerDuration(seconds: number): void {
  const runtime = useRuntimeStore.getState()
  if (!runtime.timerRunning) runtime.setTimerRemaining(seconds)
}

export function switchTimerMode(mode: 'countdown' | 'stopwatch', durationSec: number): void {
  const runtime = useRuntimeStore.getState()
  runtime.setTimerRunning(false)
  runtime.setTimerRemaining(mode === 'countdown' ? durationSec : 0)
}
