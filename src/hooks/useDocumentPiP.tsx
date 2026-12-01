import { useCallback, useEffect, useState } from 'react'

type DocumentPictureInPictureApi = {
  requestWindow: (options: {
    width: number
    height: number
    disallowReturnToOpener?: boolean
    preferInitialWindowPlacement?: boolean
  }) => Promise<Window>
  window: Window | null
}

function getApi(): DocumentPictureInPictureApi | null {
  if (typeof window === 'undefined') return null
  const api = (window as unknown as { documentPictureInPicture?: DocumentPictureInPictureApi }).documentPictureInPicture
  return api ?? null
}

export function useDocumentPiP(): {
  supported: boolean
  pipWindow: Window | null
  open: () => Promise<boolean>
  close: () => void
} {
  const [pipWindow, setPipWindow] = useState<Window | null>(null)
  const supported = typeof window !== 'undefined' && !!getApi() && !new URLSearchParams(window.location.search).has('nopip')

  const close = useCallback(() => {
    const api = getApi()
    const win = api?.window ?? pipWindow
    win?.close()
    setPipWindow(null)
  }, [pipWindow])

  const open = useCallback(async () => {
    const api = getApi()
    if (!api) return false
    try {
      const win = await api.requestWindow({ width: 400, height: 300, disallowReturnToOpener: false })
      copyStyles(win)
      win.document.documentElement.className = document.documentElement.className
      win.document.body.className = 'bg-ink-950 text-ink-200 m-0 overflow-hidden'
      win.addEventListener('pagehide', () => setPipWindow(null))
      setPipWindow(win)
      return true
    } catch {
      return false
    }
  }, [])

  useEffect(() => {
    return () => {
      if (pipWindow && !pipWindow.closed) pipWindow.close()
    }
  }, [pipWindow])

  return { supported, pipWindow, open, close }
}

function copyStyles(target: Window): void {
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const css = Array.from(sheet.cssRules)
        .map((rule) => rule.cssText)
        .join('\n')
      const style = target.document.createElement('style')
      style.textContent = css
      target.document.head.appendChild(style)
    } catch {
      if (sheet.href) {
        const link = target.document.createElement('link')
        link.rel = 'stylesheet'
        link.href = sheet.href
        target.document.head.appendChild(link)
      }
    }
  }
}
