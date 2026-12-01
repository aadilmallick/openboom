import { estimateStorage, createRecordingWritable, getRecordingFile, persistStorage } from '../storage/opfs'
import { ensureImage } from '../storage/assets'
import { saveRecordingMeta } from '../storage/localDb'
import { useRuntimeStore, type RecordingMeta } from '../store/useRuntimeStore'
import { useStudioStore } from '../store/useStudioStore'
import { VIRTUAL_BACKGROUNDS } from '../lib/options'
import { reactionById } from '../lib/reactions'
import { uid } from '../lib/format'
import { AudioMixer } from './AudioMixer'
import { AudioPump } from './audioPump'
import { BackgroundSegmenter, CameraProcessor } from './CameraProcessor'
import { Compositor, type CompositorInput } from './Compositor'
import { Recorder, detectRecorderCaps, type RecorderCaps } from './Recorder'

const SCREEN_VIDEO_ID = 'openboom-screen-source'

export class StudioEngine {
  readonly compositor: Compositor
  readonly camera: CameraProcessor
  readonly audio: AudioMixer
  readonly segmenter: BackgroundSegmenter

  private screenVideo: HTMLVideoElement | null = null
  private screenStream: MediaStream | null = null
  private rec: Recorder | null = null
  private audioPump: AudioPump | null = null
  private rafId: number | null = null
  private worker: Worker | null = null
  private lastFrame = 0
  private recordClock = 0
  private recordFileName = ''
  private recordStartedAt = 0
  private lastElapsedPush = 0
  private lastLevelPush = 0
  private mountedContainer: HTMLElement | null = null
  private logoImage: HTMLImageElement | null = null
  private wallpaperImage: HTMLImageElement | null = null
  private logoRequested: number | null = null
  private wallpaperRequested: number | null = null
  private segmenterStarted = false
  private backgroundCache = new Map<string, HTMLCanvasElement>()
  private stageWindow: Window | null = null
  private stageWatcher: number | null = null
  private disposed = false
  caps: RecorderCaps | null = null
  lastError: string | null = null

  constructor() {
    this.compositor = new Compositor()
    this.camera = new CameraProcessor()
    this.audio = new AudioMixer()
    this.segmenter = new BackgroundSegmenter()
    this.compositor.canvas.className = 'h-full w-full rounded-[18px] bg-ink-950 object-contain'
    this.compositor.canvas.setAttribute('data-testid', 'stage-canvas')
    this.compositor.canvas.setAttribute('aria-label', 'Live studio preview')

    this.screenVideo = document.createElement('video')
    this.screenVideo.id = SCREEN_VIDEO_ID
    this.screenVideo.autoplay = true
    this.screenVideo.muted = true
    this.screenVideo.playsInline = true
    this.screenVideo.style.position = 'fixed'
    this.screenVideo.style.left = '-4px'
    this.screenVideo.style.top = '-4px'
    this.screenVideo.style.width = '2px'
    this.screenVideo.style.height = '2px'
    this.screenVideo.style.opacity = '0.01'
    this.screenVideo.style.pointerEvents = 'none'
    this.screenVideo.setAttribute('aria-hidden', 'true')
    document.body.appendChild(this.screenVideo)
  }

  mount(container: HTMLElement): void {
    if (this.mountedContainer === container) return
    this.unmount()
    this.mountedContainer = container
    container.appendChild(this.compositor.canvas)
    this.startLoop()
  }

  unmount(): void {
    if (this.mountedContainer && this.compositor.canvas.parentElement === this.mountedContainer) {
      this.mountedContainer.removeChild(this.compositor.canvas)
    }
    this.mountedContainer = null
  }

  private startLoop(): void {
    if (this.rafId !== null || this.worker) return
    this.startRaf()
  }

  private startRaf(): void {
    if (this.rafId !== null) return
    const tick = (time: number) => {
      this.rafId = requestAnimationFrame(tick)
      this.frame(time)
    }
    this.rafId = requestAnimationFrame(tick)
  }

  private stopRaf(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
  }

  private startWorker(): void {
    if (this.worker) return
    const fps = useRuntimeStore.getState().fps
    const worker = new Worker(new URL('../workers/renderClock.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<{ type: string }>) => {
      if (event.data.type === 'tick') this.frame(performance.now())
    }
    worker.postMessage({ type: 'start', fps })
    this.worker = worker
    this.stopRaf()
    useRuntimeStore.getState().setRenderMode('worker')
  }

  private stopWorker(): void {
    if (!this.worker) return
    this.worker.postMessage({ type: 'stop' })
    this.worker.terminate()
    this.worker = null
    useRuntimeStore.getState().setRenderMode('raf')
  }

  syncLoop(): void {
    if (this.disposed) return
    const runtime = useRuntimeStore.getState()
    const wantsFixedClock = runtime.recording !== 'idle' || runtime.stageOpen
    if (wantsFixedClock) {
      if (!this.worker) {
        this.startWorker()
      } else if (runtime.fps !== this.workerFps) {
        this.stopWorker()
        this.startWorker()
      }
    } else if (this.worker) {
      this.stopWorker()
      this.startRaf()
    }
    if (!wantsFixedClock && this.rafId === null) this.startRaf()
  }

  private workerFps = 30

  setFps(fps: 30 | 60): void {
    useRuntimeStore.getState().setFps(fps)
    if (this.worker) {
      this.stopWorker()
      this.startWorker()
    }
  }

  private startingCamera = false
  private startingMic = false

  async startCamera(): Promise<void> {
    if (this.startingCamera) return
    this.startingCamera = true
    const runtime = useRuntimeStore.getState()
    const studio = useStudioStore.getState()
    runtime.setCamera('starting')
    try {
      await this.camera.start(studio.video.deviceId)
      runtime.setCamera('live')
    } catch (error) {
      const message = describeMediaError(error, 'camera')
      const denied = error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'SecurityError')
      runtime.setCamera(denied ? 'denied' : 'error', message)
      this.lastError = message
      this.startingCamera = false
      return
    }
    this.startingCamera = false
    void this.startMic()
  }

  stopCamera(): void {
    this.camera.stop()
    useRuntimeStore.getState().setCamera('idle')
  }

  async switchCamera(deviceId: string): Promise<void> {
    useStudioStore.getState().setVideo({ deviceId })
    await this.startCamera()
  }

  async startScreen(): Promise<void> {
    const runtime = useRuntimeStore.getState()
    if (!navigator.mediaDevices?.getDisplayMedia) {
      runtime.setScreen('error', 'Screen capture is not supported in this browser')
      runtime.toast('Screen capture is unavailable here', 'error')
      return
    }
    runtime.setScreen('starting')
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 30 } },
        audio: { systemAudio: 'include' } as MediaTrackConstraints,
      })
      await this.attachScreenStream(stream)
      runtime.setScreen('live')
      const hasAudio = stream.getAudioTracks().length > 0
      runtime.toast(
        hasAudio
          ? 'Screen shared with system audio'
          : 'Screen shared — tick “Share system audio” next time to capture call audio',
        'success',
      )
    } catch (error) {
      const denied = error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'AbortError')
      if (denied) {
        runtime.setScreen('idle')
      } else {
        runtime.setScreen('error', describeMediaError(error, 'screen'))
        runtime.toast(describeMediaError(error, 'screen'), 'error')
      }
    }
  }

  private async attachScreenStream(stream: MediaStream): Promise<void> {
    this.detachScreenStream()
    this.screenStream = stream
    if (this.screenVideo) {
      this.screenVideo.srcObject = stream
      await this.screenVideo.play().catch(() => undefined)
    }
    for (const track of stream.getVideoTracks()) {
      track.addEventListener('ended', () => this.detachScreenStream())
    }
    await this.audio.attachSystemAudio(stream)
  }

  private detachScreenStream(): void {
    if (this.screenStream) {
      for (const track of this.screenStream.getTracks()) track.stop()
    }
    this.screenStream = null
    if (this.screenVideo) this.screenVideo.srcObject = null
    void this.audio.attachSystemAudio(null)
    const runtime = useRuntimeStore.getState()
    if (runtime.screen !== 'idle') runtime.setScreen('idle')
  }

  stopScreen(): void {
    this.detachScreenStream()
  }

  async swapScreen(): Promise<void> {
    this.detachScreenStream()
    await this.startScreen()
  }

  async startMic(): Promise<void> {
    if (this.startingMic) return
    this.startingMic = true
    const runtime = useRuntimeStore.getState()
    const studio = useStudioStore.getState()
    runtime.setMic('starting')
    try {
      await this.audio.startMic(studio.video.microphoneId)
      this.audio.setMuted(false)
      runtime.setMic('live')
    } catch (error) {
      const denied = error instanceof DOMException && error.name === 'NotAllowedError'
      runtime.setMic('error', describeMediaError(error, 'microphone'))
      if (!denied) runtime.toast(describeMediaError(error, 'microphone'), 'error')
    } finally {
      this.startingMic = false
    }
  }

  toggleMute(): void {
    const runtime = useRuntimeStore.getState()
    const next = !this.audio.mutedState
    this.audio.setMuted(next)
    runtime.setMicMuted(next)
    runtime.toast(next ? 'Microphone muted' : 'Microphone live', 'info')
  }

  setMicMuted(muted: boolean): void {
    this.audio.setMuted(muted)
    useRuntimeStore.getState().setMicMuted(muted)
  }

  private frame(now: number): void {
    if (this.disposed) return
    const runtime = useRuntimeStore.getState()
    this.workerFps = runtime.fps
    if (runtime.recording !== 'idle' || runtime.stageOpen) {
      if (!this.worker) this.syncLoop()
    } else if (this.worker) {
      this.syncLoop()
    }

    const dt = this.lastFrame === 0 ? 1 / 30 : Math.min(0.3, (now - this.lastFrame) / 1000)
    this.lastFrame = now
    const studio = useStudioStore.getState()
    const { video, layout, theme, timer } = studio

    if (this.camera.stream) {
      this.updateSegmentation(video.bgMode, now)
      this.prepareVirtualBackground(video.bgMode, video.bgId, video.bgAssetId)
      this.camera.render(video, now / 1000)
    }

    this.ensureThemeImages(theme.logoAssetId, theme.backdropAssetId)

    const input: CompositorInput = {
      layout,
      video,
      theme,
      timer: {
        mode: timer.mode,
        remaining: runtime.timerRemaining,
        topic: timer.topic,
        position: timer.position,
        running: runtime.timerRunning,
        total: timer.durationSec,
      },
      cameraCanvas: this.camera.canvas,
      cameraLive: this.camera.live,
      cameraMessage: this.cameraMessage(runtime.camera),
      screenVideo: this.screenVideo,
      screenLive: runtime.screen === 'live' && !!this.screenVideo?.videoWidth,
      wallpaper: this.wallpaperImage,
      logo: this.logoImage,
      now,
    }

    this.compositor.render(input)

    if (this.rec && runtime.recording === 'recording') {
      this.recordClock += dt
      this.rec.capture(this.recordClock)
      if (now - this.lastElapsedPush > 200) {
        this.lastElapsedPush = now
        runtime.setRecordElapsed(this.recordClock)
      }
    }

    if (now - this.lastLevelPush > 120) {
      this.lastLevelPush = now
      const levels = this.audio.levels()
      runtime.setLevels(levels.mic, levels.system)
    }
  }

  private cameraMessage(status: ReturnType<typeof useRuntimeStore.getState>['camera']): string {
    switch (status) {
      case 'starting':
        return 'Starting camera…'
      case 'denied':
        return 'Camera access is blocked'
      case 'error':
        return 'Camera unavailable'
      default:
        return 'Camera is off'
    }
  }

  private updateSegmentation(bgMode: string, now: number): void {
    const needsMask = bgMode === 'blur' || bgMode === 'virtual'
    if (!needsMask) {
      this.camera.clearMask()
      return
    }
    if (!this.segmenter.ready) {
      if (!this.segmenterStarted) {
        this.segmenterStarted = true
        useRuntimeStore.getState().setSeg('loading')
        void this.segmenter.init().then((ok) => {
          useRuntimeStore.getState().setSeg(ok ? 'ready' : 'unavailable', !ok)
        })
      }
      return
    }
    const result = this.segmenter.segment(this.camera.video, now)
    if (result) this.camera.updateMask(result.values, result.width, result.height)
  }

  private prepareVirtualBackground(bgMode: string, bgId: string, bgAssetId: number | null): void {
    if (bgMode !== 'virtual' && bgMode !== 'chroma') return
    if (bgMode === 'chroma' && bgAssetId == null) {
      // Chroma keying can run with no plate at all; transparency wins.
      return
    }
    if (bgAssetId != null) {
      const cached = this.backgroundCache.get(`asset-${bgAssetId}`)
      if (cached) {
        this.camera.setBackgroundSource(cached, `asset-${bgAssetId}`)
        return
      }
      void ensureImage(bgAssetId).then((image) => {
        if (!image) return
        const canvas = document.createElement('canvas')
        canvas.width = 1280
        canvas.height = 720
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        const scale = Math.max(1280 / image.naturalWidth, 720 / image.naturalHeight)
        ctx.drawImage(
          image,
          (1280 - image.naturalWidth * scale) / 2,
          (720 - image.naturalHeight * scale) / 2,
          image.naturalWidth * scale,
          image.naturalHeight * scale,
        )
        this.backgroundCache.set(`asset-${bgAssetId}`, canvas)
      })
      return
    }
    const preset = VIRTUAL_BACKGROUNDS.find((bg) => bg.id === bgId) ?? VIRTUAL_BACKGROUNDS[0]
    let canvas = this.backgroundCache.get(preset.id)
    if (!canvas) {
      canvas = document.createElement('canvas')
      canvas.width = 1280
      canvas.height = 720
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const gradient = ctx.createLinearGradient(0, 0, 1280, 720)
      gradient.addColorStop(0, preset.colors[0])
      gradient.addColorStop(0.55, preset.colors[1])
      gradient.addColorStop(1, preset.colors[2] ?? preset.colors[1])
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, 1280, 720)
      const glow = ctx.createRadialGradient(420, 220, 20, 420, 220, 720)
      glow.addColorStop(0, 'rgba(255,255,255,0.18)')
      glow.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, 1280, 720)
      this.backgroundCache.set(preset.id, canvas)
    }
    this.camera.setBackgroundSource(canvas, preset.id)
  }

  private ensureThemeImages(logoId: number | null, wallpaperId: number | null): void {
    if (logoId !== this.logoRequested) {
      this.logoRequested = logoId
      this.logoImage = null
      if (logoId != null) {
        void ensureImage(logoId).then((image) => {
          if (image) this.logoImage = image
        })
      }
    }
    if (wallpaperId !== this.wallpaperRequested) {
      this.wallpaperRequested = wallpaperId
      this.wallpaperImage = null
      if (wallpaperId != null) {
        void ensureImage(wallpaperId).then((image) => {
          if (image) this.wallpaperImage = image
        })
      }
    }
  }

  async detectCaps(): Promise<RecorderCaps | null> {
    try {
      this.caps = await detectRecorderCaps()
      return this.caps
    } catch (error) {
      this.caps = null
      this.lastError = error instanceof Error ? error.message : 'Video encoding unavailable'
      return null
    }
  }

  async record(): Promise<void> {
    const runtime = useRuntimeStore.getState()
    if (runtime.recording !== 'idle') return
    runtime.setRecording('starting')
    try {
      const caps = this.caps ?? (await detectRecorderCaps())
      this.caps = caps
      await persistStorage()
      if (!this.audio.mixedTrack && runtime.mic !== 'live') {
        // Recording narration is optional; the take simply has no audio track.
      }
      const fileName = `take-${Date.now()}.${caps.extension}`
      const { writable } = await createRecordingWritable(fileName)
      const audioTrack = this.audio.mixedTrack
      const rec = new Recorder(runtime.fps)
      await rec.start({
        canvas: this.compositor.canvas,
        writable,
        caps,
        audioTrack,
        fps: runtime.fps,
      })
      this.rec = rec
      if (audioTrack && caps.audioCodec && AudioPump.supported()) {
        try {
          const context = await this.audio.ensureContext()
          this.audioPump = new AudioPump(audioTrack, context, (buffer) => rec.pushAudio(buffer))
          this.audioPump.start()
        } catch {
          this.audioPump = null
        }
      }
      this.recordFileName = fileName
      this.recordClock = 0
      this.recordStartedAt = Date.now()
      runtime.clearClips()
      runtime.setRecordElapsed(0)
      runtime.setRecording('recording')
      runtime.toast(`Recording ${caps.label}`, 'success')
      this.syncLoop()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Recording could not start'
      useRuntimeStore.getState().setRecording('idle')
      useRuntimeStore.getState().toast(message, 'error')
    }
  }

  pauseRecording(): void {
    const runtime = useRuntimeStore.getState()
    if (runtime.recording !== 'recording' || !this.rec) return
    this.rec.pause()
    this.audioPump?.pause()
    runtime.addClip(this.recordClock)
    runtime.setRecording('paused')
    runtime.toast(`Clip ${runtime.clips.length + 1} started`, 'info')
  }

  resumeRecording(): void {
    const runtime = useRuntimeStore.getState()
    if (runtime.recording !== 'paused' || !this.rec) return
    this.rec.resume()
    this.audioPump?.resume()
    runtime.setRecording('recording')
  }

  async stopRecording(): Promise<void> {
    const runtime = useRuntimeStore.getState()
    if (!this.rec) return
    runtime.setRecording('finalizing')
    const duration = this.recordClock
    const fileName = this.recordFileName
    const clips = [...runtime.clips]
    const startedAt = this.recordStartedAt
    try {
      await this.audioPump?.stop()
      this.audioPump = null
      await this.rec.stop()
      this.rec = null
      const file = await getRecordingFile(fileName)
      if (!file) throw new Error('The take could not be read back from local storage')
      const extension = (fileName.split('.').pop() ?? 'mp4') as 'mp4' | 'webm'
      const meta: RecordingMeta = {
        id: uid('take'),
        title: `Take · ${new Date(startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`,
        durationSec: Math.max(0.1, duration),
        sizeBytes: file.size,
        createdAt: startedAt,
        fileName,
        mimeType: this.caps?.mimeType ?? (extension === 'webm' ? 'video/webm' : 'video/mp4'),
        extension,
        clips,
        thumbnail: this.makeThumbnail(),
        hasAudio: !!this.audio.mixedTrack && !!this.caps?.audioCodec,
        videoCodec: this.caps?.label ?? 'H.264',
      }
      await saveRecordingMeta(meta)
      runtime.upsertRecording(meta)
      runtime.setActiveRecording(meta.id)
      runtime.setRecording('idle')
      runtime.setRecordElapsed(0)
      runtime.clearClips()
      const storage = await estimateStorage()
      runtime.setStorage(storage.usage, storage.quota)
      runtime.openTrim(meta)
      runtime.toast('Take saved — trim it or send it to disk', 'success')
      this.syncLoop()
    } catch (error) {
      this.rec = null
      runtime.setRecording('idle')
      runtime.toast(error instanceof Error ? error.message : 'Recording could not be saved', 'error')
      this.syncLoop()
    }
  }

  private makeThumbnail(): string {
    const canvas = document.createElement('canvas')
    canvas.width = 480
    canvas.height = 270
    const ctx = canvas.getContext('2d')
    if (!ctx) return ''
    ctx.fillStyle = '#0b0d11'
    ctx.fillRect(0, 0, 480, 270)
    try {
      ctx.drawImage(this.compositor.canvas, 0, 0, 480, 270)
    } catch {
      /* thumbnail is best-effort */
    }
    return canvas.toDataURL('image/jpeg', 0.62)
  }

  triggerReaction(id: string): void {
    const def = reactionById(id)
    if (!def) return
    const now = performance.now()
    if (def.kind === 'effect') {
      if (id === 'confetti') this.compositor.overlayEngine.triggerConfetti(now)
      if (id === 'spotlight') this.compositor.overlayEngine.triggerSpotlight(now)
      if (id === 'flash') this.compositor.overlayEngine.triggerFlash(now)
      return
    }
    this.compositor.overlayEngine.triggerEmoji(def.emoji, now)
  }

  async triggerSticker(assetId: number): Promise<void> {
    const image = await ensureImage(assetId)
    if (!image) {
      useRuntimeStore.getState().toast('That sticker could not be loaded', 'error')
      return
    }
    this.compositor.overlayEngine.triggerSticker(image, performance.now())
  }

  openStage(): void {
    if (this.stageWindow && !this.stageWindow.closed) {
      this.stageWindow.focus()
      return
    }
    const win = window.open(
      '',
      'openboom-stage',
      'width=1280,height=720,menubar=no,toolbar=no,location=no,status=no',
    )
    if (!win) {
      useRuntimeStore.getState().toast('Popup blocked — allow popups to open the Stage window', 'error')
      return
    }
    win.document.title = 'OpenBoom Stage'
    win.document.body.innerHTML = ''
    const style = win.document.createElement('style')
    style.textContent = `
      html, body { margin: 0; height: 100%; background: #05060a; overflow: hidden; }
      video { width: 100vw; height: 100vh; object-fit: contain; display: block; }
      .badge { position: fixed; left: 18px; bottom: 16px; font: 500 12px -apple-system, BlinkMacSystemFont, sans-serif;
        color: rgba(255,255,255,0.7); letter-spacing: 0.08em; text-transform: uppercase;
        background: rgba(9,11,17,0.65); border: 1px solid rgba(255,255,255,0.12);
        padding: 7px 12px; border-radius: 999px; display: flex; gap: 8px; align-items: center;
        transition: opacity 400ms ease; }
      .dot { width: 7px; height: 7px; border-radius: 999px; background: #f43f5e; }
    `
    win.document.head.appendChild(style)
    const video = win.document.createElement('video')
    video.autoplay = true
    video.muted = true
    video.playsInline = true
    video.setAttribute('aria-label', 'OpenBoom stage output')
    win.document.body.appendChild(video)
    const badge = win.document.createElement('div')
    badge.className = 'badge'
    badge.innerHTML = '<span class="dot"></span><span>OpenBoom Stage · share this window</span>'
    win.document.body.appendChild(badge)
    win.setTimeout(() => {
      badge.style.opacity = '0'
    }, 6000)

    const stream = this.compositor.canvas.captureStream(useRuntimeStore.getState().fps)
    video.srcObject = stream
    void video.play().catch(() => undefined)
    this.stageWindow = win
    useRuntimeStore.getState().setStageOpen(true)
    this.syncLoop()
    this.beginStageWatch()

    win.addEventListener('beforeunload', () => this.finishStage())
  }

  private beginStageWatch(): void {
    if (this.stageWatcher !== null) return
    this.stageWatcher = window.setInterval(() => {
      if (!this.stageWindow || this.stageWindow.closed) this.finishStage()
    }, 400)
  }

  private finishStage(): void {
    if (this.stageWatcher !== null) {
      window.clearInterval(this.stageWatcher)
      this.stageWatcher = null
    }
    this.stageWindow = null
    if (useRuntimeStore.getState().stageOpen) {
      useRuntimeStore.getState().setStageOpen(false)
      this.syncLoop()
    }
  }

  closeStage(): void {
    const win = this.stageWindow
    this.finishStage()
    win?.close()
  }

  refreshStorage(): void {
    void estimateStorage().then(({ usage, quota }) => {
      useRuntimeStore.getState().setStorage(usage, quota)
    })
  }

  dispose(): void {
    this.disposed = true
    this.stopRaf()
    this.stopWorker()
    void this.audioPump?.stop()
    this.audioPump = null
    void this.rec?.cancel()
    this.rec = null
    this.detachScreenStream()
    this.camera.dispose()
    this.segmenter.close()
    this.audio.dispose()
    this.compositor.dispose()
    this.closeStage()
    this.screenVideo?.remove()
    this.unmount()
  }
}

function describeMediaError(error: unknown, kind: 'camera' | 'microphone' | 'screen'): string {
  if (error instanceof DOMException) {
    switch (error.name) {
      case 'NotAllowedError':
        return `${capitalize(kind)} permission was denied`
      case 'NotFoundError':
        return `No ${kind} device was found`
      case 'NotReadableError':
        return `${capitalize(kind)} is already in use by another app`
      case 'OverconstrainedError':
        return `That ${kind} does not support the requested settings`
      default:
        return error.message || `${capitalize(kind)} could not start`
    }
  }
  if (error instanceof Error) return error.message
  return `${capitalize(kind)} could not start`
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

export const engine = new StudioEngine()

export function AudioPumpSupported(): boolean {
  return AudioPump.supported()
}
