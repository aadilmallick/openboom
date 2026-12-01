import { useSyncExternalStore } from 'react'
import {
  applyServiceWorkerUpdate,
  dismissOfflineReady,
  dismissUpdate,
  getServiceWorkerState,
  subscribeServiceWorker,
} from '../pwa/serviceWorker'

export function useServiceWorkerUpdate() {
  const state = useSyncExternalStore(subscribeServiceWorker, getServiceWorkerState, getServiceWorkerState)
  return { ...state, applyUpdate: applyServiceWorkerUpdate, dismissUpdate, dismissOfflineReady }
}
