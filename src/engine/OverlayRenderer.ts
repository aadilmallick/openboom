import { BACKDROPS, FONT_PAIRS } from '../lib/options'
import { clamp, formatClock, formatDuration } from '../lib/format'
import type { Geometry, ThemeSettings, TimerPosition } from '../types/studio'

type Particle = {
  kind: 'emoji' | 'confetti' | 'sticker'
  emoji?: string
  image?: HTMLImageElement
  x: number
  y: number
  vx: number
  vy: number
  size: number
  rotation: number
  spin: number
  age: number
  ttl: number
  color?: string
  wobble: number
}

export type TimerView = {
  mode: 'countdown' | 'stopwatch'
  remaining: number
  topic: string
  position: TimerPosition
  running: boolean
  total: number
}

const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2))
  ctx.beginPath()
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius)
    return
  }
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function fontFor(theme: ThemeSettings) {
  const pair = FONT_PAIRS.find((f) => f.id === theme.fontPair) ?? FONT_PAIRS[0]
  return { display: pair.display, body: pair.body }
}

function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const int = Number.parseInt(full, 16)
  return `rgba(${(int >> 16) & 255}, ${(int >> 8) & 255}, ${int & 255}, ${alpha})`
}

export class OverlayRenderer {
  private particles: Particle[] = []
  private spotlightUntil = 0
  private flashUntil = 0
  private sticker: { image: HTMLImageElement; until: number; startedAt: number } | null = null

  triggerEmoji(emoji: string, now: number): void {
    const count = 18
    for (let i = 0; i < count; i += 1) {
      const x = 1920 * (0.12 + Math.random() * 0.76)
      const y = 1080 + Math.random() * 120
      const life = 2.4 + Math.random() * 1.6
      this.particles.push({
        kind: 'emoji',
        emoji,
        x,
        y,
        vx: (Math.random() - 0.5) * 130,
        vy: -(280 + Math.random() * 420),
        size: 54 + Math.random() * 54,
        rotation: (Math.random() - 0.5) * 0.4,
        spin: (Math.random() - 0.5) * 0.5,
        age: now,
        ttl: now + life * 1000,
        wobble: Math.random() * Math.PI * 2,
      })
    }
  }

  triggerConfetti(now: number): void {
    const colors = ['#818CF8', '#38BDF8', '#34D399', '#FBBF24', '#FB7185', '#F472B6']
    for (let i = 0; i < 150; i += 1) {
      this.particles.push({
        kind: 'confetti',
        x: Math.random() * 1920,
        y: -60 - Math.random() * 300,
        vx: (Math.random() - 0.5) * 200,
        vy: 180 + Math.random() * 320,
        size: 10 + Math.random() * 16,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 8,
        age: now,
        ttl: now + 4200 + Math.random() * 1400,
        color: colors[i % colors.length],
        wobble: Math.random() * Math.PI * 2,
      })
    }
  }

  triggerSpotlight(now: number): void {
    this.spotlightUntil = now + 2600
  }

  triggerFlash(now: number): void {
    this.flashUntil = now + 520
  }

  triggerSticker(image: HTMLImageElement, now: number, durationMs = 4000): void {
    this.sticker = { image, until: now + durationMs, startedAt: now }
  }

  clear(): void {
    this.particles = []
    this.sticker = null
    this.spotlightUntil = 0
    this.flashUntil = 0
  }

  drawEffects(ctx: CanvasRenderingContext2D, now: number): void {
    if (now < this.spotlightUntil) {
      const remaining = (this.spotlightUntil - now) / 2600
      const strength = Math.min(1, remaining * 1.8)
      const gradient = ctx.createRadialGradient(960, 560, 220, 960, 560, 1100)
      gradient.addColorStop(0, 'rgba(0,0,0,0)')
      gradient.addColorStop(1, `rgba(0,0,0,${0.62 * strength})`)
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, 1920, 1080)
    }

    this.drawParticles(ctx, now)

    if (this.sticker) {
      const { image, until, startedAt } = this.sticker
      const life = (until - now) / (until - startedAt)
      if (life <= 0 || !image.complete || !image.naturalWidth) {
        this.sticker = null
      } else {
        const inT = clamp((now - startedAt) / 320, 0, 1)
        const scale = 0.75 + 0.25 * inT
        const alpha = Math.min(1, life * 3) * inT
        const w = 420 * scale
        const h = (image.naturalHeight / image.naturalWidth) * w
        const x = 1920 - w - 96
        const y = 260 - h / 2
        ctx.save()
        ctx.globalAlpha = alpha
        ctx.shadowColor = 'rgba(0,0,0,0.5)'
        ctx.shadowBlur = 48
        ctx.drawImage(image, x, y, w, h)
        ctx.restore()
      }
    }

    if (now < this.flashUntil) {
      const alpha = ((this.flashUntil - now) / 520) * 0.65
      ctx.fillStyle = `rgba(255,255,255,${alpha})`
      ctx.fillRect(0, 0, 1920, 1080)
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, now: number): void {
    if (this.particles.length === 0) return
    const dt = 1 / 30
    ctx.save()
    for (const particle of this.particles) {
      const life = (particle.ttl - now) / 1000
      if (life <= 0) continue
      particle.age += dt
      particle.x += particle.vx * dt + Math.sin(now / 500 + particle.wobble) * 6
      particle.y += particle.vy * dt
      particle.rotation += particle.spin * dt
      if (particle.kind === 'confetti') particle.vy += 22 * dt
      const fade = clamp(life / 0.7, 0, 1)
      ctx.globalAlpha = fade
      if (particle.kind === 'emoji') {
        ctx.save()
        ctx.translate(particle.x, particle.y)
        ctx.rotate(particle.rotation)
        ctx.font = `${particle.size}px ${EMOJI_FONT}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(particle.emoji ?? '', 0, 0)
        ctx.restore()
      } else {
        ctx.save()
        ctx.translate(particle.x, particle.y)
        ctx.rotate(particle.rotation)
        ctx.fillStyle = particle.color ?? '#fff'
        ctx.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2)
        ctx.restore()
      }
    }
    ctx.restore()
    this.particles = this.particles.filter((p) => p.ttl > now)
  }

  drawBackdrop(
    ctx: CanvasRenderingContext2D,
    theme: ThemeSettings,
    wallpaper: HTMLImageElement | null,
    now: number,
  ): void {
    const preset = BACKDROPS.find((b) => b.id === theme.backdrop) ?? BACKDROPS[1]
    if (wallpaper && wallpaper.complete && wallpaper.naturalWidth > 0) {
      const scale = Math.max(1920 / wallpaper.naturalWidth, 1080 / wallpaper.naturalHeight)
      const w = wallpaper.naturalWidth * scale
      const h = wallpaper.naturalHeight * scale
      ctx.drawImage(wallpaper, (1920 - w) / 2, (1080 - h) / 2, w, h)
      ctx.fillStyle = 'rgba(6, 8, 12, 0.34)'
      ctx.fillRect(0, 0, 1920, 1080)
      return
    }

    const base = ctx.createLinearGradient(0, 0, 1920, 1080)
    base.addColorStop(0, preset.colors[0])
    base.addColorStop(0.55, preset.colors[1] ?? preset.colors[0])
    base.addColorStop(1, preset.colors[preset.colors.length - 1])
    ctx.fillStyle = base
    ctx.fillRect(0, 0, 1920, 1080)

    const drift = Math.sin(now / 5200) * 90
    const glow = ctx.createRadialGradient(520 + drift, 180, 20, 520 + drift, 180, 900)
    glow.addColorStop(0, withAlpha(theme.accent, 0.34))
    glow.addColorStop(1, withAlpha(theme.accent, 0))
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 1920, 1080)

    const cool = ctx.createRadialGradient(1560, 940, 40, 1560, 940, 760)
    cool.addColorStop(0, 'rgba(56, 189, 248, 0.20)')
    cool.addColorStop(1, 'rgba(56, 189, 248, 0)')
    ctx.fillStyle = cool
    ctx.fillRect(0, 0, 1920, 1080)

    // Fine grid texture keeps flat backdrops from banding.
    ctx.save()
    ctx.globalAlpha = 0.08
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 1
    for (let x = 0; x < 1920; x += 80) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, 1080)
      ctx.stroke()
    }
    ctx.restore()
  }

  drawScreenPlaceholder(ctx: CanvasRenderingContext2D, rect: Geometry, accent: string): void {
    ctx.save()
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, rect.radius)
    ctx.clip()

    const bg = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h)
    bg.addColorStop(0, '#121722')
    bg.addColorStop(1, '#0b0f17')
    ctx.fillStyle = bg
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h)

    const pad = Math.max(24, rect.w * 0.035)
    const barH = Math.max(38, rect.h * 0.052)
    ctx.fillStyle = 'rgba(255,255,255,0.045)'
    roundRect(ctx, rect.x + pad, rect.y + pad, rect.w - pad * 2, barH, barH / 2)
    ctx.fill()

    const dotY = rect.y + pad + barH / 2
    const dotR = Math.max(5, barH * 0.13)
    const colors = ['#FB7185', '#FBBF24', '#34D399']
    colors.forEach((color, index) => {
      ctx.fillStyle = color
      ctx.globalAlpha = 0.85
      ctx.beginPath()
      ctx.arc(rect.x + pad + barH * 0.55 + index * dotR * 3, dotY, dotR, 0, Math.PI * 2)
      ctx.fill()
    })
    ctx.globalAlpha = 1

    const contentY = rect.y + pad + barH + pad * 0.9
    const contentH = rect.h - (contentY - rect.y) - pad
    const sidebarW = (rect.w - pad * 3) * 0.26

    ctx.fillStyle = 'rgba(255,255,255,0.035)'
    roundRect(ctx, rect.x + pad, contentY, sidebarW, contentH, 18)
    ctx.fill()

    ctx.fillStyle = withAlpha(accent, 0.85)
    roundRect(ctx, rect.x + pad * 1.6, contentY + pad, sidebarW * 0.6, 12, 6)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.14)'
    for (let i = 0; i < 6; i += 1) {
      roundRect(ctx, rect.x + pad * 1.6, contentY + pad + 44 + i * 30, sidebarW * (0.5 + (i % 3) * 0.12), 9, 5)
      ctx.fill()
    }

    const mainX = rect.x + pad * 2 + sidebarW
    const mainW = rect.w - mainX + rect.x - pad
    const chartH = contentH * 0.52
    ctx.fillStyle = 'rgba(255,255,255,0.03)'
    roundRect(ctx, mainX, contentY, mainW, chartH, 20)
    ctx.fill()

    const barCount = 9
    const barW = (mainW * 0.72) / barCount
    for (let i = 0; i < barCount; i += 1) {
      const height = chartH * (0.18 + ((i * 37) % 60) / 100)
      const gradient = ctx.createLinearGradient(0, contentY + chartH - height, 0, contentY + chartH)
      gradient.addColorStop(0, withAlpha(accent, 0.95))
      gradient.addColorStop(1, withAlpha(accent, 0.18))
      ctx.fillStyle = gradient
      roundRect(
        ctx,
        mainX + mainW * 0.12 + i * barW * 1.12,
        contentY + chartH - height - 24,
        barW,
        height,
        8,
      )
      ctx.fill()
    }

    ctx.fillStyle = 'rgba(255,255,255,0.12)'
    for (let i = 0; i < 3; i += 1) {
      roundRect(ctx, mainX, contentY + chartH + 28 + i * 26, mainW * (0.9 - i * 0.16), 11, 6)
      ctx.fill()
    }

    const labelSize = Math.max(16, Math.round(rect.w * 0.014))
    ctx.font = `600 ${labelSize}px -apple-system, BlinkMacSystemFont, sans-serif`
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('No screen shared yet — hit Share Screen to present a window', rect.x + rect.w / 2, rect.y + rect.h * 0.93)
    ctx.restore()

    ctx.save()
    ctx.strokeStyle = 'rgba(255,255,255,0.09)'
    ctx.lineWidth = 2
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, rect.radius)
    ctx.stroke()
    ctx.restore()
  }

  drawLogo(
    ctx: CanvasRenderingContext2D,
    theme: ThemeSettings,
    logo: HTMLImageElement | null,
    margin = 64,
  ): void {
    if (!theme.showLogo || !logo || !logo.complete || !logo.naturalWidth) return
    const base = 96 * (theme.logoScale / 100)
    const ratio = logo.naturalHeight / logo.naturalWidth
    const w = base
    const h = base * ratio
    const x = theme.logoCorner.includes('l') ? margin : 1920 - margin - w
    const y = theme.logoCorner.includes('t') ? margin : 1080 - margin - h
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.4)'
    ctx.shadowBlur = 24
    ctx.drawImage(logo, x, y, w, h)
    ctx.restore()
  }

  drawLowerThird(
    ctx: CanvasRenderingContext2D,
    theme: ThemeSettings,
    logo: HTMLImageElement | null,
    now: number,
  ): void {
    if (!theme.showLowerThird) return
    const { display, body } = fontFor(theme)
    const clock = formatClock(new Date(), false)
    const margin = 72
    const bottom = 1080 - margin
    const location = theme.showLocation ? theme.location : ''
    const title = theme.showTitle ? theme.title : ''
    const name = theme.showName ? theme.name : ''

    if (!name && !title && !location && !theme.showClock) return

    ctx.save()
    ctx.textBaseline = 'middle'

    if (theme.preset === 'broadcast') {
      const nameSize = 54
      const titleSize = 26
      ctx.font = `800 ${nameSize}px ${display}`
      const nameWidth = name ? ctx.measureText(name.toUpperCase()).width : 0
      ctx.font = `500 ${titleSize}px ${body}`
      const titleWidth = title ? ctx.measureText(title).width : 0
      const width = clamp(Math.max(nameWidth, titleWidth) + 140, 460, 1180)
      const height = 176
      const x = margin
      const y = bottom - height

      ctx.fillStyle = 'rgba(6, 8, 12, 0.82)'
      ctx.fillRect(x, y, width, height)
      ctx.fillStyle = theme.accent
      ctx.fillRect(x, y, width, 8)

      if (name) {
        ctx.fillStyle = '#ffffff'
        ctx.font = `800 ${nameSize}px ${display}`
        ctx.fillText(name.toUpperCase(), x + 48, y + 70)
      }
      if (title) {
        ctx.fillStyle = 'rgba(255,255,255,0.62)'
        ctx.font = `500 ${titleSize}px ${body}`
        ctx.fillText(title, x + 48, y + 124)
      }
      if (theme.showClock) {
        ctx.fillStyle = theme.accent
        ctx.font = `700 24px "SF Mono", ui-monospace, monospace`
        ctx.textAlign = 'right'
        ctx.fillText(clock, x + width - 40, y + 52)
        if (location) {
          ctx.fillStyle = 'rgba(255,255,255,0.5)'
          ctx.font = `500 20px ${body}`
          ctx.fillText(location, x + width - 40, y + 88)
        }
        ctx.textAlign = 'left'
      }
    } else if (theme.preset === 'pill') {
      const nameSize = 38
      ctx.font = `600 ${nameSize}px ${display}`
      const nameWidth = name ? ctx.measureText(name).width : 0
      ctx.font = `500 22px ${body}`
      const titleWidth = title ? ctx.measureText(title).width : 0
      const clockWidth = theme.showClock ? 96 : 0
      const height = 92
      const width = clamp(nameWidth + titleWidth + clockWidth + 150, 320, 1200)
      const x = margin
      const y = bottom - height

      ctx.fillStyle = 'rgba(10, 12, 18, 0.72)'
      ctx.strokeStyle = withAlpha(theme.accent, 0.32)
      ctx.lineWidth = 2
      roundRect(ctx, x, y, width, height, height / 2)
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = theme.accent
      ctx.beginPath()
      ctx.arc(x + 44, y + height / 2, 7, 0, Math.PI * 2)
      ctx.fill()

      let cursor = x + 70
      if (name) {
        ctx.fillStyle = '#ffffff'
        ctx.font = `600 ${nameSize}px ${display}`
        ctx.fillText(name, cursor, y + height / 2 + 1)
        cursor += nameWidth + 20
      }
      if (title) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)'
        ctx.font = `500 22px ${body}`
        ctx.fillText(title, cursor, y + height / 2 + 2)
      }
      if (theme.showClock) {
        ctx.fillStyle = theme.accent
        ctx.font = `600 22px "SF Mono", ui-monospace, monospace`
        ctx.textAlign = 'right'
        ctx.fillText(clock, x + width - 40, y + height / 2 + 1)
        ctx.textAlign = 'left'
      }
    } else if (theme.preset === 'editorial') {
      const x = margin
      const y = bottom - 150
      ctx.fillStyle = theme.accent
      ctx.fillRect(x, y - 40, 76, 4)
      if (name) {
        ctx.fillStyle = '#ffffff'
        ctx.font = `500 62px ${display}`
        ctx.fillText(name, x, y + 22)
      }
      if (title) {
        ctx.fillStyle = 'rgba(255,255,255,0.6)'
        ctx.font = `500 22px ${body}`
        ctx.fillText(title.toUpperCase(), x + 2, y + 76)
      }
      if (theme.showClock) {
        ctx.fillStyle = 'rgba(255,255,255,0.72)'
        ctx.font = `400 22px "SF Mono", ui-monospace, monospace`
        ctx.textAlign = 'right'
        ctx.fillText(clock, 1920 - margin, y + 22)
        if (location) {
          ctx.fillStyle = 'rgba(255,255,255,0.42)'
          ctx.font = `400 18px ${body}`
          ctx.fillText(location, 1920 - margin, y + 56)
        }
        ctx.textAlign = 'left'
      }
    } else {
      const nameSize = 46
      const titleSize = 24
      ctx.font = `600 ${nameSize}px ${display}`
      const nameWidth = name ? ctx.measureText(name).width : 0
      ctx.font = `500 ${titleSize}px ${body}`
      const titleWidth = title ? ctx.measureText(title).width : 0
      const width = clamp(Math.max(nameWidth, titleWidth) + 200, 480, 1240)
      const height = 150
      const x = margin
      const y = bottom - height

      const gradient = ctx.createLinearGradient(x, y, x + width, y + height)
      gradient.addColorStop(0, 'rgba(12, 15, 22, 0.78)')
      gradient.addColorStop(1, 'rgba(12, 15, 22, 0.62)')
      ctx.fillStyle = gradient
      ctx.strokeStyle = 'rgba(255,255,255,0.13)'
      ctx.lineWidth = 1.5
      roundRect(ctx, x, y, width, height, 26)
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = theme.accent
      roundRect(ctx, x + 28, y + 34, 5, height - 68, 3)
      ctx.fill()

      if (name) {
        ctx.fillStyle = '#ffffff'
        ctx.font = `600 ${nameSize}px ${display}`
        ctx.fillText(name, x + 58, y + 58)
      }
      if (title) {
        ctx.fillStyle = 'rgba(255,255,255,0.58)'
        ctx.font = `500 ${titleSize}px ${body}`
        ctx.fillText(title, x + 58, y + 102)
      }

      if (theme.showClock) {
        ctx.textAlign = 'right'
        ctx.fillStyle = theme.accent
        ctx.font = `600 24px "SF Mono", ui-monospace, monospace`
        ctx.fillText(clock, x + width - 36, y + 54)
        if (location) {
          ctx.fillStyle = 'rgba(255,255,255,0.45)'
          ctx.font = `500 20px ${body}`
          ctx.fillText(location, x + width - 36, y + 92)
        }
        ctx.textAlign = 'left'
      }
    }

    ctx.restore()
    this.drawLogo(ctx, theme, logo, 64)
  }

  drawTimer(ctx: CanvasRenderingContext2D, timer: TimerView, theme: ThemeSettings, now: number): void {
    const { display } = fontFor(theme)
    const seconds = Math.max(0, Math.ceil(timer.remaining))
    const label = timer.mode === 'countdown' ? formatDuration(seconds) : formatDuration(timer.remaining)
    const urgent = timer.mode === 'countdown' && seconds <= 10 && timer.running
    const pulse = urgent ? 0.72 + Math.abs(Math.sin(now / 220)) * 0.28 : 1

    if (timer.position === 'fullscreen') {
      ctx.save()
      ctx.fillStyle = 'rgba(6, 8, 12, 0.72)'
      ctx.fillRect(0, 0, 1920, 1080)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = urgent ? '#FB7185' : '#ffffff'
      ctx.font = `600 210px ${display}`
      ctx.fillText(label, 960, 520)
      if (timer.topic) {
        ctx.fillStyle = 'rgba(255,255,255,0.6)'
        ctx.font = `500 40px ${display}`
        ctx.fillText(timer.topic, 960, 680)
      }
      ctx.fillStyle = withAlpha(theme.accent, 0.9)
      ctx.fillRect(760, 760, 400, 4)
      ctx.restore()
      return
    }

    ctx.save()
    const w = 268
    const h = 108
    const x = 1920 - w - 64
    const y = 64
    ctx.globalAlpha = pulse
    ctx.fillStyle = 'rgba(9, 11, 17, 0.78)'
    ctx.strokeStyle = urgent ? 'rgba(251, 113, 133, 0.7)' : withAlpha(theme.accent, 0.35)
    ctx.lineWidth = 2
    roundRect(ctx, x, y, w, h, 28)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = urgent ? '#FB7185' : theme.accent
    ctx.beginPath()
    ctx.arc(x + 34, y + h / 2, 6, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#ffffff'
    ctx.font = `600 40px "SF Mono", ui-monospace, monospace`
    ctx.textBaseline = 'middle'
    ctx.fillText(label, x + 56, y + h / 2 + 2)

    if (timer.topic) {
      ctx.fillStyle = 'rgba(255,255,255,0.42)'
      ctx.font = `500 17px ${display}`
      ctx.fillText(timer.topic.slice(0, 26), x + 22, y + h - 16)
    }
    ctx.restore()
  }

  drawCamOffPoster(
    ctx: CanvasRenderingContext2D,
    rect: Geometry,
    theme: ThemeSettings,
    logo: HTMLImageElement | null,
    message: string,
  ): void {
    const { display, body } = fontFor(theme)
    ctx.save()
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, rect.radius)
    ctx.clip()

    const gradient = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h)
    gradient.addColorStop(0, '#131a2c')
    gradient.addColorStop(0.5, '#0d1220')
    gradient.addColorStop(1, '#1a1330')
    ctx.fillStyle = gradient
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h)

    const glow = ctx.createRadialGradient(
      rect.x + rect.w * 0.5,
      rect.y + rect.h * 0.42,
      10,
      rect.x + rect.w * 0.5,
      rect.y + rect.h * 0.42,
      Math.max(rect.w, rect.h) * 0.62,
    )
    glow.addColorStop(0, withAlpha(theme.accent, 0.32))
    glow.addColorStop(1, withAlpha(theme.accent, 0))
    ctx.fillStyle = glow
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h)

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const centerX = rect.x + rect.w / 2
    const centerY = rect.y + rect.h / 2

    const avatarR = Math.min(rect.w, rect.h) * 0.13
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.strokeStyle = withAlpha(theme.accent, 0.5)
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(centerX, centerY - avatarR * 1.5, avatarR, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#ffffff'
    ctx.font = `600 ${Math.round(avatarR * 0.9)}px ${display}`
    const initials = (theme.name || 'OpenBoom')
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
    ctx.fillText(initials, centerX, centerY - avatarR * 1.45)

    if (theme.showName) {
      ctx.fillStyle = '#ffffff'
      ctx.font = `600 ${Math.round(Math.min(64, rect.w * 0.055))}px ${display}`
      ctx.fillText(theme.name, centerX, centerY + 30)
    }
    if (theme.showTitle) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)'
      ctx.font = `500 ${Math.round(Math.min(28, rect.w * 0.026))}px ${body}`
      ctx.fillText(theme.title, centerX, centerY + 78)
    }

    const pillW = Math.min(rect.w * 0.62, 520)
    const pillH = Math.max(46, rect.h * 0.062)
    ctx.fillStyle = withAlpha(theme.accent, 0.16)
    ctx.strokeStyle = withAlpha(theme.accent, 0.5)
    ctx.lineWidth = 1.5
    roundRect(ctx, centerX - pillW / 2, centerY + 128, pillW, pillH, pillH / 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.font = `600 ${Math.round(pillH * 0.42)}px ${display}`
    ctx.fillText(message || theme.statusMessage, centerX, centerY + 128 + pillH / 2 + 1)

    if (logo && logo.complete && logo.naturalWidth) {
      const lw = Math.min(140, rect.w * 0.13)
      const lh = (logo.naturalHeight / logo.naturalWidth) * lw
      ctx.globalAlpha = 0.9
      ctx.drawImage(logo, centerX - lw / 2, rect.y + rect.h - lh - 52, lw, lh)
    }
    ctx.restore()
  }
}
