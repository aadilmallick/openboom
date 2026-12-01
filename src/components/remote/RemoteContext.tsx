import { createContext, useCallback, useContext, useEffect, type ReactNode } from 'react'
import { useDocumentPiP } from '../../hooks/useDocumentPiP'
import { useRuntimeStore } from '../../store/useRuntimeStore'

type RemoteContextValue = {
  supported: boolean
  pipWindow: Window | null
  remoteOpen: boolean
  openRemote: () => Promise<void>
  closeRemote: () => void
}

const RemoteContext = createContext<RemoteContextValue | null>(null)

export function RemoteProvider({ children }: { children: ReactNode }) {
  const { supported, pipWindow, open, close } = useDocumentPiP()
  const remoteOpen = useRuntimeStore((state) => state.remoteOpen)
  const setRemoteOpen = useRuntimeStore((state) => state.setRemoteOpen)
  const toast = useRuntimeStore((state) => state.toast)

  const openRemote = useCallback(async () => {
    if (remoteOpen) {
      close()
      setRemoteOpen(false)
      return
    }
    setRemoteOpen(true)
    if (!supported) {
      toast('Document Picture-in-Picture is unavailable — using the in-app remote', 'info')
      return
    }
    const opened = await open()
    if (!opened) {
      toast('Could not open the floating window — using the in-app remote', 'info')
    }
  }, [remoteOpen, supported, open, close, setRemoteOpen, toast])

  const closeRemote = useCallback(() => {
    close()
    setRemoteOpen(false)
  }, [close, setRemoteOpen])

  useEffect(() => {
    if (!remoteOpen && pipWindow) close()
  }, [remoteOpen, pipWindow, close])

  useEffect(() => {
    if (remoteOpen && supported && !pipWindow) {
      // The floating window was closed by the user; fall back to the in-app dock.
    }
  }, [remoteOpen, supported, pipWindow])

  return (
    <RemoteContext.Provider value={{ supported, pipWindow, remoteOpen, openRemote, closeRemote }}>
      {children}
    </RemoteContext.Provider>
  )
}

export function useRemote(): RemoteContextValue {
  const value = useContext(RemoteContext)
  if (!value) throw new Error('useRemote must be used inside RemoteProvider')
  return value
}
