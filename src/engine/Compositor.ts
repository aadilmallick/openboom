import { clamp, easeOutCubic } from '../lib/format'
import { PIP_SIZES } from '../lib/options'
import type { Geometry, LayoutSettings, ThemeSettings, VideoSettings } from '../types/studio'
import { OverlayRenderer, roundRect, type TimerView } from './OverlayRenderer'

export const STAGE_WIDTH = 1920
export const STAGE_HEIGHT = 1080

export type CompositorInput = {
  layout: LayoutSettings
  video: VideoSettings
  theme: ThemeSettings
  timer: TimerView
  cameraCanvas: HTMLCanvasElement | null
  cameraLive: boolean
  cameraMessage: string
  screenVideo: HTMLVideoElement | null
  screenLive: boolean
  wallpaper: HTMLImageElement | null
  logo: HTMLImageElement | null
  now: number
}

type LayerPlan = {
  screen: Geometry | null
  camera: Geometry
  cutout: boolean
  mobileDevice: Geometry | null
  pipRing: boolean
}

function geom(x: number, y: number, w: number, h: number, radius: number, alpha = 1): Geometry {
  return { x, y, w, h, radius, alpha }
}

function same(a: Geometry, b: Geometry): boolean {
  return (
    Math.abs(a.x - b.x) < 0.5 &&
    Math.abs(a.y - b.y) < 0.5 &&
    Math.abs(a.w - b.w) < 0.5 &&
    Math.abs(a.h - b.h) < 0.5 &&
    Math.abs(a.radius - b.radius) < 0.5 &&
    Math.abs(a.alpha - b.alpha) < 0.01
  )
}

class AnimatedGeom {
  private from: Geometry
  private to: Geometry
  private start: number
  private duration = 380
  current: Geometry

  constructor(initial: Geometry) {
    this.from = initial
    this.to = initial
    this.current = initial
    this.start = -Infinity
  }

  set(target: Geometry, now: number): void {
    if (same(this.to, target)) return
    this.from = this.valueOf(now)
    this.to = target
    this.start = now
  }

  valueOf(now: number): Geometry {
    const t = clamp((now - this.start) / this.duration, 0, 1)
    if (t >= 1) {
      this.current = this.to
      return this.to
    }
    const e = easeOutCubic(t)
    const lerp = (a: number, b: number) => a + (b - a) * e
    this.current = {
      x: lerp(this.from.x, this.to.x),
      y: lerp(this.from.y, this.to.y),
      w: lerp(this.from.w, this.to.w),
      h: lerp(this.from.h, this.to.h),
      radius: lerp(this.from.radius, this.to.radius),
      alpha: lerp(this.from.alpha, this.to.alpha),
    }
    return this.current
  }
}

class AnimatedScalar {
  private from = 0
  private to = 0
  private start = -Infinity
  private duration = 380

  set(target: number, now: number, duration = 380): void {
    if (Math.abs(this.to - target) < 0.001) return
    this.from = this.valueOf(now)
    this.to = target
    this.start = now
    this.duration = duration
  }

  valueOf(now: number): number {
    const t = clamp((now - this.start) / this.duration, 0, 1)
    return this.from + (this.to - this.from) * easeOutCubic(t)
  }
}

export class Compositor {
  readonly canvas: HTMLCanvasElement
  readonly ctx: CanvasRenderingContext2D
  private overlays: OverlayRenderer
  private screenGeom: AnimatedGeom
  private cameraGeom: AnimatedGeom
  private deviceGeom: AnimatedGeom
  private zoom: AnimatedScalar
  private camOffAlpha: AnimatedScalar

  constructor(canvas?: HTMLCanvasElement) {
    this.canvas = canvas ?? document.createElement('canvas')
    this.canvas.width = STAGE_WIDTH
    this.canvas.height = STAGE_HEIGHT
    const ctx = this.canvas.getContext('2d', { alpha: false, desynchronized: true })
    if (!ctx) throw new Error('Canvas 2D is unavailable')
    this.ctx = ctx
    this.overlays = new OverlayRenderer()
    this.screenGeom = new AnimatedGeom(geom(0, 0, STAGE_WIDTH, STAGE_HEIGHT, 0))
    this.cameraGeom = new AnimatedGeom(geom(0, 0, STAGE_WIDTH, STAGE_HEIGHT, 0))
    this.deviceGeom = new AnimatedGeom(geom(1180, 60, 470, 960, 60))
    this.zoom = new AnimatedScalar()
    this.camOffAlpha = new AnimatedScalar()
  }

  get overlayEngine(): OverlayRenderer {
    return this.overlays
  }

  private plan(layout: LayoutSettings, video: VideoSettings): LayerPlan {
    const pad = layout.screenPadding ? 64 : 0
    const inner = geom(pad, pad, STAGE_WIDTH - pad * 2, STAGE_HEIGHT - pad * 2, pad > 0 ? 28 : 0)

    switch (layout.layout) {
      case 'camera-only':
        return {
          screen: null,
          camera: geom(0, 0, STAGE_WIDTH, STAGE_HEIGHT, 0),
          cutout: false,
          mobileDevice: null,
          pipRing: false,
        }
      case 'pip': {
        const size = PIP_SIZES.find((s) => s.id === layout.pipSize)?.px ?? 520
        const margin = 56
        const x = layout.pipCorner.includes('l') ? margin : STAGE_WIDTH - size - margin
        const y = layout.pipCorner.includes('t') ? margin : STAGE_HEIGHT - size - margin
        const radius = layout.pipShape === 'circle' ? size / 2 : 34
        return {
          screen: geom(0, 0, STAGE_WIDTH, STAGE_HEIGHT, 0),
          camera: geom(x, y, size, size, radius),
          cutout: false,
          mobileDevice: null,
          pipRing: true,
        }
      }
      case 'side-by-side': {
        const gap = 40
        const ratio = layout.split / 100
        const screenW = (inner.w - gap) * ratio
        const cameraW = inner.w - gap - screenW
        return {
          screen: geom(inner.x, inner.y, screenW, inner.h, 26),
          camera: geom(inner.x + screenW + gap, inner.y, cameraW, inner.h, 26),
          cutout: false,
          mobileDevice: null,
          pipRing: false,
        }
      }
      case 'presenter-overlay': {
        const cutout = video.bgMode === 'chroma'
        return {
          screen: geom(0, 0, STAGE_WIDTH, STAGE_HEIGHT, 0),
          camera: cutout
            ? geom(STAGE_WIDTH - 860, STAGE_HEIGHT - 1020, 860, 1020, 0)
            : geom(STAGE_WIDTH - 620 - 56, STAGE_HEIGHT - 620 - 56, 620, 620, 36),
          cutout,
          mobileDevice: null,
          pipRing: false,
        }
      }
      case 'screen-only':
        return {
          screen: inner,
          camera: geom(0, 0, 0, 0, 0, 0),
          cutout: false,
          mobileDevice: null,
          pipRing: false,
        }
      case 'mobile-frame': {
        const deviceW = 468
        const deviceH = 948
        const device = geom(STAGE_WIDTH - pad - deviceW - 28, (STAGE_HEIGHT - deviceH) / 2, deviceW, deviceH, 68)
        const cameraW = device.x - pad - 84
        return {
          screen: geom(device.x + 22, device.y + 22, device.w - 44, device.h - 44, 50),
          camera: geom(inner.x + 24, inner.y + 48, cameraW, inner.h - 96, 30),
          cutout: false,
          mobileDevice: device,
          pipRing: false,
        }
      }
      default:
        return {
          screen: null,
          camera: geom(0, 0, STAGE_WIDTH, STAGE_HEIGHT, 0),
          cutout: false,
          mobileDevice: null,
          pipRing: false,
        }
    }
  }

  render(input: CompositorInput): void {
    const { ctx, now } = { ctx: this.ctx, now: input.now }
    const plan = this.plan(input.layout, input.video)

    this.screenGeom.set(plan.screen ?? geom(0, 0, 0, 0, 0, 0), now)
    this.cameraGeom.set(plan.camera, now)
    if (plan.mobileDevice) this.deviceGeom.set(plan.mobileDevice, now)
    this.camOffAlpha.set(input.layout.camOff ? 1 : 0, now, 320)

    const screen = this.screenGeom.valueOf(now)
    const camera = this.cameraGeom.valueOf(now)
    const camOff = this.camOffAlpha.valueOf(now)

    const targetZoom = input.layout.magnify ? input.layout.zoomLevel : 1
    this.zoom.set(targetZoom, now)
    const zoom = this.zoom.valueOf(now)
    const hasScreen = !!plan.screen

    ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT)
    this.overlays.drawBackdrop(ctx, input.theme, input.wallpaper, now)

    if (plan.mobileDevice) {
      this.drawDeviceBezel(ctx, this.deviceGeom.valueOf(now), input.theme)
    }

    if (hasScreen && screen.w > 1 && screen.h > 1) {
      this.drawScreenLayer(ctx, screen, input, zoom, input.layout.zoomX, input.layout.zoomY)
    }

    if (camera.w > 1 && camera.h > 1) {
      const layoutZoom = hasScreen ? 1 : zoom
      this.drawCameraLayer(ctx, camera, input, camOff, plan, layoutZoom)
    }

    if (input.theme.showLowerThird) {
      this.overlays.drawLowerThird(ctx, input.theme, input.logo, now)
    } else {
      this.overlays.drawLogo(ctx, input.theme, input.logo)
    }

    if (input.timer.running || input.timer.remaining !== input.timer.total || input.timer.mode === 'stopwatch') {
      this.overlays.drawTimer(ctx, input.timer, input.theme, now)
    }

    this.overlays.drawEffects(ctx, now)
  }

  private drawScreenLayer(
    ctx: CanvasRenderingContext2D,
    rect: Geometry,
    input: CompositorInput,
    zoom: number,
    fx: number,
    fy: number,
  ): void {
    ctx.save()
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, rect.radius)
    ctx.clip()

    ctx.save()
    const cx = rect.x + rect.w * clamp(fx, 0.02, 0.98)
    const cy = rect.y + rect.h * clamp(fy, 0.02, 0.98)
    ctx.translate(cx, cy)
    ctx.scale(zoom, zoom)
    ctx.translate(-cx, -cy)

    if (input.screenLive && input.screenVideo && input.screenVideo.videoWidth > 0) {
      drawCover(ctx, input.screenVideo, rect)
    } else {
      this.overlays.drawScreenPlaceholder(ctx, rect, input.theme.accent)
    }
    ctx.restore()

    if (zoom > 1.01) {
      const vignette = ctx.createRadialGradient(
        rect.x + rect.w / 2,
        rect.y + rect.h / 2,
        rect.w * 0.3,
        rect.x + rect.w / 2,
        rect.y + rect.h / 2,
        rect.w * 0.75,
      )
      vignette.addColorStop(0, 'rgba(0,0,0,0)')
      vignette.addColorStop(1, 'rgba(0,0,0,0.32)')
      ctx.fillStyle = vignette
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h)
    }

    ctx.restore()

    if (input.layout.layout !== 'pip' && rect.x > 0.5) {
      ctx.save()
      ctx.strokeStyle = 'rgba(255,255,255,0.1)'
      ctx.lineWidth = 1.5
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, rect.radius)
      ctx.stroke()
      ctx.restore()
    }
  }

  private drawCameraLayer(
    ctx: CanvasRenderingContext2D,
    rect: Geometry,
    input: CompositorInput,
    camOff: number,
    plan: LayerPlan,
    zoom: number,
  ): void {
    const cameraCanvas = input.cameraCanvas
    const live = input.cameraLive && cameraCanvas

    if (plan.cutout) {
      if (live && camOff < 0.99) {
        ctx.save()
        ctx.globalAlpha = 1 - camOff
        const target = rect
        const sourceAspect = cameraCanvas.width / cameraCanvas.height
        const targetAspect = target.w / target.h
        let sw = cameraCanvas.width
        let sh = cameraCanvas.height
        if (sourceAspect > targetAspect) {
          sw = cameraCanvas.height * targetAspect
        } else {
          sh = cameraCanvas.width / targetAspect
        }
        const sx = (cameraCanvas.width - sw) / 2
        const sy = (cameraCanvas.height - sh) / 2
        ctx.drawImage(cameraCanvas, sx, sy, sw, sh, target.x, target.y, target.w, target.h)
        ctx.restore()
      }
      if (camOff > 0.01) {
        ctx.save()
        ctx.globalAlpha = camOff
        this.overlays.drawCamOffPoster(
          ctx,
          geom(rect.x + 120, rect.y - 40, rect.w - 240, rect.h - 120, 36),
          input.theme,
          input.logo,
          input.layout.camOffMessage,
        )
        ctx.restore()
      }
      return
    }

    ctx.save()
    if (plan.pipRing || rect.w < STAGE_WIDTH - 4) {
      ctx.shadowColor = 'rgba(0,0,0,0.55)'
      ctx.shadowBlur = 60
      ctx.shadowOffsetY = 18
    }
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, rect.radius)
    ctx.fillStyle = '#0d1118'
    ctx.fill()
    ctx.restore()

    ctx.save()
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, rect.radius)
    ctx.clip()
    if (live) {
      ctx.save()
      if (zoom > 1.01) {
        const cx = rect.x + rect.w / 2
        const cy = rect.y + rect.h / 2
        ctx.translate(cx, cy)
        ctx.scale(zoom, zoom)
        ctx.translate(-cx, -cy)
      }
      drawCover(ctx, cameraCanvas, rect)
      ctx.restore()
    } else {
      this.drawCameraIdle(ctx, rect, input.cameraMessage)
    }
    ctx.restore()

    if (plan.pipRing) {
      ctx.save()
      ctx.strokeStyle = `${input.theme.accent}cc`
      ctx.lineWidth = 4
      roundRect(ctx, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, Math.max(0, rect.radius - 2))
      ctx.stroke()
      ctx.restore()
    } else if (rect.x > 0.5) {
      ctx.save()
      ctx.strokeStyle = 'rgba(255,255,255,0.1)'
      ctx.lineWidth = 1.5
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, rect.radius)
      ctx.stroke()
      ctx.restore()
    }

    if (camOff > 0.01) {
      ctx.save()
      ctx.globalAlpha = camOff
      this.overlays.drawCamOffPoster(ctx, rect, input.theme, input.logo, input.layout.camOffMessage)
      ctx.restore()
    }
  }

  private drawCameraIdle(ctx: CanvasRenderingContext2D, rect: Geometry, message: string): void {
    const gradient = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h)
    gradient.addColorStop(0, '#141a26')
    gradient.addColorStop(1, '#0b0e15')
    ctx.fillStyle = gradient
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h)

    const cx = rect.x + rect.w / 2
    const cy = rect.y + rect.h / 2
    const r = Math.min(rect.w, rect.h) * 0.07
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(cx, cy - r * 0.9, r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.05)'
    ctx.fill()

    ctx.fillStyle = 'rgba(255,255,255,0.05)'
    roundRect(ctx, cx - r * 1.6, cy + r * 0.5, r * 3.2, r * 1.4, r * 0.5)
    ctx.fill()

    const size = Math.max(16, Math.min(30, rect.w * 0.02))
    ctx.fillStyle = 'rgba(255,255,255,0.62)'
    ctx.font = `500 ${size}px -apple-system, BlinkMacSystemFont, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(message, cx, cy + r * 3)
    ctx.fillStyle = 'rgba(255,255,255,0.32)'
    ctx.font = `400 ${size * 0.72}px -apple-system, BlinkMacSystemFont, sans-serif`
    ctx.fillText('Grant camera access, then pick a device in the Video tab', cx, cy + r * 4.2)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
  }

  private drawDeviceBezel(ctx: CanvasRenderingContext2D, rect: Geometry, theme: ThemeSettings): void {
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.6)'
    ctx.shadowBlur = 60
    ctx.shadowOffsetY = 24
    ctx.fillStyle = '#0a0c10'
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, rect.radius)
    ctx.fill()
    ctx.restore()

    ctx.save()
    const body = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h)
    body.addColorStop(0, '#2b303a')
    body.addColorStop(0.5, '#14171d')
    body.addColorStop(1, '#2a2f39')
    ctx.fillStyle = body
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, rect.radius)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.fillStyle = '#07090c'
    roundRect(ctx, rect.x + 22, rect.y + 22, rect.w - 44, rect.h - 44, 50)
    ctx.fill()

    const notchW = rect.w * 0.34
    ctx.fillStyle = '#07090c'
    roundRect(ctx, rect.x + (rect.w - notchW) / 2, rect.y + 22, notchW, 30, 15)
    ctx.fill()

    ctx.fillStyle = theme.accent
    ctx.globalAlpha = 0.55
    roundRect(ctx, rect.x + rect.w - 8, rect.y + rect.h * 0.22, 3, 90, 2)
    ctx.fill()
    ctx.restore()
  }

  dispose(): void {
    this.overlays.clear()
  }
}

export function drawCover(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource & { width?: number; height?: number },
  rect: { x: number; y: number; w: number; h: number },
): void {
  const sourceWidth =
    'videoWidth' in source
      ? (source as HTMLVideoElement).videoWidth
      : 'naturalWidth' in source
        ? (source as HTMLImageElement).naturalWidth
        : (source.width ?? 1)
  const sourceHeight =
    'videoHeight' in source
      ? (source as HTMLVideoElement).videoHeight
      : 'naturalHeight' in source
        ? (source as HTMLImageElement).naturalHeight
        : (source.height ?? 1)
  if (!sourceWidth || !sourceHeight) return
  const scale = Math.max(rect.w / sourceWidth, rect.h / sourceHeight)
  const dw = sourceWidth * scale
  const dh = sourceHeight * scale
  ctx.drawImage(source, rect.x + (rect.w - dw) / 2, rect.y + (rect.h - dh) / 2, dw, dh)
}
