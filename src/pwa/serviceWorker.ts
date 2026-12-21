/**
 * Owns the service worker lifecycle so the UI can offer a real update prompt.
 *
 * The service worker is only generated for production builds, so everything here
 * is a no-op during `vite` dev (and during tests, which run the dev server).
 */
const SW_URL = '/sw.js'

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

export function applyServiceWorkerUpdate(): void {
  const target = waitingRegistration?.waiting
  setState({ applying: true })
  if (!target) {
    reloadOnce()
    return
  }
  target.postMessage({ type: 'SKIP_WAITING' })
  // Reload even if activation is slow; the waiting worker takes over regardless.
  window.setTimeout(reloadOnce, 2000)
}

export function registerServiceWorker(): void {
  if (started) return
  started = true
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  const hadController = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // The very first install also fires this; only a real update accepted by this tab reloads.
    if (hadController && state.applying) reloadOnce()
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
