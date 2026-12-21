import { useRuntimeStore } from '../store/useRuntimeStore'

/**
 * Owns the service worker lifecycle so the UI can offer a real update prompt.
 *
 * The service worker is only generated for production builds, so everything here
 * is a no-op during `vite` dev (and during tests, which run the dev server).
 */
const SW_URL = '/sw.js'
const SW_CHANNEL = 'openboom:sw'
const RECORDING_HOLD_LOCK = 'openboom:sw-recording-hold'

export type ServiceWorkerState = {
  /** The app shell is cached and will load without a network. */
  offlineReady: boolean
  /** A newer build is installed and waiting for a reload. */
  updateReady: boolean
  /** The user accepted the update and the page is about to reload. */
  applying: boolean
}

const INITIAL_STATE: ServiceWorkerState = { offlineReady: false, updateReady: false, applying: false }

let state: ServiceWorkerState = INITIAL_STATE
let waitingRegistration: ServiceWorkerRegistration | null = null
let reloading = false
let started = false
let channel: BroadcastChannel | null = null
let releaseRecordingHold: (() => void) | null = null
let crossTabUpdateActivated = false
let pendingReload = false

const listeners = new Set<() => void>()

function setState(patch: Partial<ServiceWorkerState>): void {
  state = { ...state, ...patch }
  for (const listener of listeners) listener()
}

export function subscribeServiceWorker(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getServiceWorkerState(): ServiceWorkerState {
  return state
}

export function dismissOfflineReady(): void {
  setState({ offlineReady: false })
}

export function dismissUpdate(): void {
  setState({ updateReady: false })
}

function reloadOnce(): void {
  if (reloading) return
  reloading = true
  window.location.reload()
}

function requestReload(): void {
  if (useRuntimeStore.getState().recording === 'idle') {
    pendingReload = false
    reloadOnce()
    return
  }
  pendingReload = true
}

function activateWaitingWorker(target: ServiceWorker): void {
  channel?.postMessage({ type: 'sw-applying' })
  target.postMessage({ type: 'SKIP_WAITING' })
  // Reload even if activation is slow; the waiting worker takes over regardless.
  window.setTimeout(requestReload, 2000)
}

export function applyServiceWorkerUpdate(): void {
  const target = waitingRegistration?.waiting
  setState({ applying: true })
  if (!target) {
    requestReload()
    return
  }

  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    void navigator.locks.request(RECORDING_HOLD_LOCK, { mode: 'exclusive', ifAvailable: true }, async (lock) => {
      if (lock) {
        activateWaitingWorker(target)
        return
      }
      useRuntimeStore.getState().toast('Another tab is recording — update will apply once it finishes', 'info')
      await navigator.locks.request(RECORDING_HOLD_LOCK, { mode: 'exclusive' }, () => {
        activateWaitingWorker(target)
      })
    })
    return
  }

  activateWaitingWorker(target)
}

function syncRecordingHold(): void {
  const recording = useRuntimeStore.getState().recording
  const active = recording !== 'idle'
  if (!active && pendingReload) {
    pendingReload = false
    reloadOnce()
    return
  }
  if (active && !releaseRecordingHold && typeof navigator !== 'undefined' && navigator.locks?.request) {
    let released = false
    let resolveLock: (() => void) | null = null
    releaseRecordingHold = () => {
      released = true
      resolveLock?.()
      resolveLock = null
      releaseRecordingHold = null
    }
    void navigator.locks
      .request(RECORDING_HOLD_LOCK, { mode: 'shared' }, () => {
        if (released) return Promise.resolve()
        return new Promise<void>((resolve) => {
          resolveLock = resolve
        })
      })
      .catch(() => undefined)
  } else if (!active && releaseRecordingHold) {
    releaseRecordingHold()
  }
}

export function registerServiceWorker(): void {
  if (started) return
  started = true
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  syncRecordingHold()
  useRuntimeStore.subscribe(syncRecordingHold)

  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(SW_CHANNEL)
    channel.onmessage = (event: MessageEvent<{ type?: string }>) => {
      if (event.data?.type === 'sw-applying') {
        crossTabUpdateActivated = true
      }
    }
  }

  const hadController = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Only reload when this tab accepted the update or another tab activated it; defer if recording.
    if (hadController && (state.applying || crossTabUpdateActivated)) {
      requestReload()
    }
  })

  const start = () => void watch(hadController)
  if (document.readyState === 'complete') start()
  else window.addEventListener('load', start, { once: true })
}

async function watch(hadController: boolean): Promise<void> {
  try {
    const registration = await navigator.serviceWorker.register(SW_URL, { scope: '/' })

    if (registration.waiting && hadController) {
      waitingRegistration = registration
      setState({ updateReady: true })
    }

    registration.addEventListener('updatefound', () => {
      const installing = registration.installing
      if (!installing) return
      installing.addEventListener('statechange', () => {
        if (installing.state !== 'installed') return
        if (!hadController && !navigator.serviceWorker.controller) {
          // First visit: activate now so the studio is offline-capable immediately.
          registration.waiting?.postMessage({ type: 'SKIP_WAITING' })
          setState({ offlineReady: true })
          return
        }
        waitingRegistration = registration
        setState({ updateReady: true })
      })
    })
  } catch {
    /* Offline support is best-effort; the studio works without it. */
  }
}
