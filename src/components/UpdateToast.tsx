import { useEffect } from 'react'
import { RefreshCw, WifiOff, X } from 'lucide-react'
import { cn } from '../lib/format'
import { useServiceWorkerUpdate } from '../hooks/useServiceWorkerUpdate'

export function UpdateToast() {
  const { offlineReady, updateReady, applying, applyUpdate, dismissUpdate, dismissOfflineReady } =
    useServiceWorkerUpdate()

  useEffect(() => {
    if (!offlineReady) return
    const id = window.setTimeout(dismissOfflineReady, 7000)
    return () => window.clearTimeout(id)
  }, [offlineReady, dismissOfflineReady])

  if (!updateReady && !offlineReady) return null

  return (
    <div
      className="pointer-events-none fixed bottom-5 right-5 z-[70] flex w-[336px] max-w-[calc(100vw-2rem)] flex-col gap-2"
      aria-live="polite"
    >
      {updateReady ? (
        <div
          className="toast-in pointer-events-auto flex items-start gap-3 rounded-xl border border-brand-400/35 bg-ink-900/95 px-3.5 py-3 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.95)] backdrop-blur-xl"
          data-testid="update-toast"
          role="status"
        >
          <RefreshCw className={cn('mt-0.5 size-4 shrink-0 text-brand-300', applying && 'animate-spin')} />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-white">New build ready</p>
            <p className="mt-0.5 text-[11px] leading-snug text-ink-400">
              A newer OpenBoom is cached. Reload when you are not mid-take.
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={applyUpdate}
                disabled={applying}
                data-testid="update-reload"
              >
                <RefreshCw className={cn('size-3.5', applying && 'animate-spin')} />
                {applying ? 'Reloading…' : 'Reload'}
              </button>
              <button type="button" className="btn btn-sm" onClick={dismissUpdate} data-testid="update-dismiss">
                Later
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {offlineReady ? (
        <div
          className="toast-in pointer-events-auto flex items-start gap-3 rounded-xl border border-emerald-400/25 bg-emerald-950/85 px-3.5 py-3 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.95)] backdrop-blur-xl"
          data-testid="offline-ready-toast"
          role="status"
        >
          <WifiOff className="mt-0.5 size-4 shrink-0 text-emerald-300" />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-emerald-50">Ready offline</p>
            <p className="mt-0.5 text-[11px] leading-snug text-emerald-200/70">
              The studio, your themes and the take library now load with no network.
            </p>
          </div>
          <button
            type="button"
            className="mt-0.5 rounded-md p-0.5 text-emerald-200/60 transition hover:text-white"
            onClick={dismissOfflineReady}
            aria-label="Dismiss offline notice"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  )
}
