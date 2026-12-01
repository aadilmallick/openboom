import { useEffect } from 'react'
import { TopBar } from './components/TopBar'
import { CanvasStage } from './components/CanvasStage'
import { BottomDock } from './components/BottomDock'
import { StatusBar } from './components/StatusBar'
import { InspectorPanel } from './components/InspectorPanel'
import { recordingsModals } from './components/Modals'
import { RemoteLayer } from './components/remote/RemoteContent'
import { RemoteProvider } from './components/remote/RemoteContext'
import { Toasts } from './components/Toasts'
import { engine } from './engine/StudioEngine'
import { refreshLibrary } from './lib/library'
import { useShortcuts } from './hooks/useShortcuts'
import { useTimerTicker } from './hooks/useTimer'
import { useRuntimeStore } from './store/useRuntimeStore'
import { useStudioStore } from './store/useStudioStore'

export default function App() {
  useShortcuts()
  useTimerTicker()

  useEffect(() => {
    let cancelled = false
    void (async () => {
      if (cancelled) return
      await engine.startCamera()
      engine.refreshStorage()
      await refreshLibrary()
      const studio = useStudioStore.getState()
      const runtime = useRuntimeStore.getState()
      if (!runtime.timerRunning) runtime.setTimerRemaining(studio.timer.durationSec)
      if (new URLSearchParams(window.location.search).has('stage')) engine.openStage()
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const unsubscribe = useRuntimeStore.subscribe((state, previous) => {
      if (state.recording !== previous.recording || state.stageOpen !== previous.stageOpen) {
        engine.syncLoop()
      }
    })
    return unsubscribe
  }, [])

  return (
    <RemoteProvider>
      <div className="app-shell flex h-full min-h-0 flex-col">
        <TopBar />
        <main className="flex min-h-0 flex-1 overflow-hidden">
          <section className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <CanvasStage />
            <BottomDock />
            <StatusBar />
          </section>
          <InspectorPanel />
        </main>
        {recordingsModals()}
        <RemoteLayer />
        <Toasts />
      </div>
    </RemoteProvider>
  )
}
