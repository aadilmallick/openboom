import { paintWindow } from './window'

type ScreenInfo = {
  availLeft: number
  availTop: number
  availWidth: number
  availHeight: number
  isInternal?: boolean
  label?: string
}

type ScreenDetails = {
  screens: ScreenInfo[]
  currentScreen: ScreenInfo
}

type WindowWithScreenDetails = Window & { getScreenDetails?: () => Promise<ScreenDetails> }

export function supportsSecondDisplay(): boolean {
  return typeof window !== 'undefined' && typeof (window as WindowWithScreenDetails).getScreenDetails === 'function'
}

/**
 * Opens the prompter. The window is created synchronously (so the click gesture
 * is still valid) and then moved to a second display once Chrome answers.
 */
export async function openNotesWindow(onOpen?: (win: Window) => void): Promise<Window | null> {
  const win = window.open(
    '',
    'openboom-notes',
    'width=900,height=620,menubar=no,toolbar=no,location=no,status=no',
  )
  if (!win) return null

  paintWindow(win, { title: 'OpenBoom · Presenter notes' })
  onOpen?.(win)

  const details = (window as WindowWithScreenDetails).getScreenDetails
  if (details) {
    try {
      const screens = await details()
      const external = screens.screens.find((screen) => screen !== screens.currentScreen)
      if (external) {
        const width = Math.round(external.availWidth * 0.86)
        const height = Math.round(external.availHeight * 0.86)
        win.moveTo(external.availLeft + Math.round((external.availWidth - width) / 2), external.availTop + 48)
        win.resizeTo(width, height)
      }
    } catch {
      /* permission denied — the notes simply stay on this display */
    }
  }

  return win
}
