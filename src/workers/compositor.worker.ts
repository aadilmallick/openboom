/// <reference lib="webworker" />

import { Compositor, type CompositorInput } from '../engine/Compositor'
import type { BackgroundMode, LayoutSettings, RenderImage, ThemeSettings, TimerPosition } from '../types/studio'

type TimerPayload = {
  mode: 'countdown' | 'stopwatch'
  remaining: number
  topic: string
  position: TimerPosition
  running: boolean
  total: number
}

type DrawMessage = {
  type: 'draw'
  now: number
  layout: LayoutSettings
  theme: ThemeSettings
  timer: TimerPayload
  bgMode: BackgroundMode
  reducedMotion: boolean
  cameraMessage: string
  camera: VideoFrame | null
  screen: VideoFrame | null
}

type AssetMessage = { type: 'logo' | 'wallpaper'; image: ImageBitmap | null }
type StickerMessage = { type: 'sticker'; image: ImageBitmap; now: number }
type EffectMessage = { type: 'effect'; id: string; now: number }
type EmojiMessage = { type: 'emoji'; emoji: string; now: number }
type Message = { type: 'init' } | DrawMessage | AssetMessage | StickerMessage | EffectMessage | EmojiMessage

const WIDTH = 1920
const HEIGHT = 1080

let compositor: Compositor | null = null
let logo: RenderImage | null = null
let wallpaper: RenderImage | null = null
let busy = false

function post(message: unknown, transfer: Transferable[] = []): void {
  self.postMessage(message, { transfer })
}

function handleDraw(message: DrawMessage): void {
  if (!compositor) return
  // Backpressure: the main thread already has a frame in flight, so skip this tick.
  if (busy) {
    message.camera?.close()
    message.screen?.close()
    post({ type: 'dropped' })
    return
  }
  busy = true
  try {
    const input: CompositorInput = {
      layout: message.layout,
      bgMode: message.bgMode,
      theme: message.theme,
      timer: message.timer,
      camera: message.camera
        ? { source: message.camera, width: message.camera.displayWidth, height: message.camera.displayHeight }
        : null,
      cameraMessage: message.cameraMessage,
      screen: message.screen
        ? { source: message.screen, width: message.screen.displayWidth, height: message.screen.displayHeight }
        : null,
      wallpaper,
      logo,
      now: message.now,
    }
    compositor.reducedMotion = message.reducedMotion
    compositor.render(input)
    message.camera?.close()
    message.screen?.close()
    const bitmap = compositor.canvas instanceof OffscreenCanvas ? compositor.canvas.transferToImageBitmap() : null
    if (!bitmap) throw new Error('Offscreen canvas is unavailable')
    post({ type: 'frame', bitmap, now: message.now }, [bitmap])
  } catch (error) {
    message.camera?.close()
    message.screen?.close()
    post({ type: 'error', message: error instanceof Error ? error.message : 'Offscreen render failed' })
  } finally {
    busy = false
  }
}

self.onmessage = (event: MessageEvent<Message>) => {
  const message = event.data
  switch (message.type) {
    case 'init': {
      try {
        const canvas = new OffscreenCanvas(WIDTH, HEIGHT)
        compositor = new Compositor(canvas)
        post({ type: 'ready' })
      } catch (error) {
        post({ type: 'error', message: error instanceof Error ? error.message : 'Offscreen canvas unavailable' })
      }
      return
    }
    case 'draw':
      handleDraw(message)
      return
    case 'logo':
      logo?.source instanceof ImageBitmap && logo.source.close()
      logo = message.image ? { source: message.image, width: message.image.width, height: message.image.height } : null
      return
    case 'wallpaper':
      wallpaper?.source instanceof ImageBitmap && wallpaper.source.close()
      wallpaper = message.image ? { source: message.image, width: message.image.width, height: message.image.height } : null
      return
    case 'sticker':
      compositor?.overlayEngine.triggerSticker(
        { source: message.image, width: message.image.width, height: message.image.height },
        message.now,
      )
      return
    case 'effect': {
      const engine = compositor?.overlayEngine
      if (!engine) return
      if (message.id === 'confetti') engine.triggerConfetti(message.now)
      else if (message.id === 'spotlight') engine.triggerSpotlight(message.now)
      else if (message.id === 'flash') engine.triggerFlash(message.now)
      return
    }
    case 'emoji':
      compositor?.overlayEngine.triggerEmoji(message.emoji, message.now)
      return
    default:
      return
  }
}

export {}
