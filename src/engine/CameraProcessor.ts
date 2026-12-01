import { COLOR_PRESETS } from '../lib/options'
import type { VideoSettings } from '../types/studio'
import { FRAGMENT_SHADER, VERTEX_SHADER } from './shaders'

const LOCAL_WASM = '/wasm'
const LOCAL_MODEL = '/models/selfie_segmenter_landscape.tflite'
const CDN_WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm'
const CDN_MODEL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter_landscape/float16/latest/selfie_segmenter_landscape.tflite'

export const CAMERA_CANVAS_WIDTH = 1280
export const CAMERA_CANVAS_HEIGHT = 720

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const int = Number.parseInt(full || '00ff00', 16)
  return [((int >> 16) & 255) / 255, ((int >> 8) & 255) / 255, (int & 255) / 255]
}

export class CameraProcessor {
  readonly canvas: HTMLCanvasElement
  readonly video: HTMLVideoElement
  stream: MediaStream | null = null
  private gl: WebGL2RenderingContext
  private program: WebGLProgram
  private uniforms: Record<string, WebGLUniformLocation | null> = {}
  private frameTexture: WebGLTexture
  private maskTexture: WebGLTexture
  private backgroundTexture: WebGLTexture
  private maskCanvas: HTMLCanvasElement
  private maskCtx: CanvasRenderingContext2D
  private backgroundCanvas: HTMLCanvasElement
  private backgroundCtx: CanvasRenderingContext2D
  private hasMask = false
  private backgroundKey = ''
  private disposed = false

  constructor() {
    this.canvas = document.createElement('canvas')
    this.canvas.width = CAMERA_CANVAS_WIDTH
    this.canvas.height = CAMERA_CANVAS_HEIGHT

    const gl = this.canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      antialias: false,
      desynchronized: true,
    })
    if (!gl) throw new Error('WebGL2 is required for camera enhancement')
    this.gl = gl

    this.video = document.createElement('video')
    this.video.autoplay = true
    this.video.muted = true
    this.video.playsInline = true
    this.video.style.position = 'fixed'
    this.video.style.left = '-4px'
    this.video.style.top = '-4px'
    this.video.style.width = '2px'
    this.video.style.height = '2px'
    this.video.style.opacity = '0.01'
    this.video.style.pointerEvents = 'none'
    this.video.setAttribute('aria-hidden', 'true')
    document.body.appendChild(this.video)

    this.program = this.buildProgram()
    this.frameTexture = this.createTexture()
    this.maskTexture = this.createTexture()
    this.backgroundTexture = this.createTexture()

    this.maskCanvas = document.createElement('canvas')
    this.maskCanvas.width = 256
    this.maskCanvas.height = 256
    this.maskCtx = this.maskCanvas.getContext('2d', { willReadFrequently: false })!
    this.backgroundCanvas = document.createElement('canvas')
    this.backgroundCanvas.width = CAMERA_CANVAS_WIDTH
    this.backgroundCanvas.height = CAMERA_CANVAS_HEIGHT
    this.backgroundCtx = this.backgroundCanvas.getContext('2d')!

    this.gl.pixelStorei(this.gl.UNPACK_FLIP_Y_WEBGL, true)
    this.gl.useProgram(this.program)

    const buffer = this.gl.createBuffer()
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer)
    this.gl.bufferData(
      this.gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      this.gl.STATIC_DRAW,
    )
    const location = this.gl.getAttribLocation(this.program, 'a_pos')
    this.gl.enableVertexAttribArray(location)
    this.gl.vertexAttribPointer(location, 2, this.gl.FLOAT, false, 0, 0)

    const uniformNames = [
      'u_frame',
      'u_mask',
      'u_bg',
      'u_hasMask',
      'u_hasBg',
      'u_texel',
      'u_flip',
      'u_zoom',
      'u_pan',
      'u_aspectFix',
      'u_brightness',
      'u_contrast',
      'u_saturation',
      'u_warmth',
      'u_smoothing',
      'u_bgMode',
      'u_blur',
      'u_chroma',
      'u_similarity',
      'u_smoothness',
      'u_spill',
      'u_time',
    ]
    for (const name of uniformNames) {
      this.uniforms[name] = this.gl.getUniformLocation(this.program, name)
    }
    this.gl.uniform1i(this.uniforms.u_frame ?? null, 0)
    this.gl.uniform1i(this.uniforms.u_mask ?? null, 1)
    this.gl.uniform1i(this.uniforms.u_bg ?? null, 2)
    this.gl.uniform2f(this.uniforms.u_texel ?? null, 1 / CAMERA_CANVAS_WIDTH, 1 / CAMERA_CANVAS_HEIGHT)

    this.drawEmpty()
  }

  private buildProgram(): WebGLProgram {
    const gl = this.gl
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)
      if (!shader) throw new Error('Unable to create shader')
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader)
        gl.deleteShader(shader)
        throw new Error(`Shader compile failed: ${log}`)
      }
      return shader
    }
    const vertex = compile(gl.VERTEX_SHADER, VERTEX_SHADER)
    const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
    const program = gl.createProgram()
    if (!program) throw new Error('Unable to create program')
    gl.attachShader(program, vertex)
    gl.attachShader(program, fragment)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`Program link failed: ${gl.getProgramInfoLog(program)}`)
    }
    gl.deleteShader(vertex)
    gl.deleteShader(fragment)
    return program
  }

  private createTexture(): WebGLTexture {
    const texture = this.gl.createTexture()
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture)
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE)
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE)
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR)
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR)
    this.gl.texImage2D(
      this.gl.TEXTURE_2D,
      0,
      this.gl.RGBA,
      1,
      1,
      0,
      this.gl.RGBA,
      this.gl.UNSIGNED_BYTE,
      new Uint8Array([20, 24, 34, 255]),
    )
    return texture
  }

  get live(): boolean {
    return !!this.stream && this.video.readyState >= 2
  }

  async start(deviceId?: string): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera capture is not supported in this browser')
    }
    this.stop()
    const constraints: MediaStreamConstraints = {
      video: {
        ...(deviceId && deviceId !== 'default' ? { deviceId: { exact: deviceId } } : {}),
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 30, max: 30 },
      },
      audio: false,
    }
    const stream = await navigator.mediaDevices.getUserMedia(constraints)
    this.stream = stream
    this.video.srcObject = stream
    await this.video.play().catch(() => undefined)
    if (this.video.readyState < 2) {
      await new Promise<void>((resolve) => {
        const onReady = () => {
          this.video.removeEventListener('loadeddata', onReady)
          resolve()
        }
        this.video.addEventListener('loadeddata', onReady)
        window.setTimeout(resolve, 2500)
      })
    }
  }

  stop(): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop()
      this.stream = null
    }
    this.video.srcObject = null
    this.hasMask = false
    this.drawEmpty()
  }

  setBackgroundSource(source: HTMLImageElement | HTMLCanvasElement | null, key: string): void {
    if (this.backgroundKey === key) return
    this.backgroundKey = key
    const ctx = this.backgroundCtx
    ctx.clearRect(0, 0, this.backgroundCanvas.width, this.backgroundCanvas.height)
    if (!source) return
    const sw = 'naturalWidth' in source ? source.naturalWidth : source.width
    const sh = 'naturalHeight' in source ? source.naturalHeight : source.height
    if (!sw || !sh) return
    const scale = Math.max(this.backgroundCanvas.width / sw, this.backgroundCanvas.height / sh)
    const dw = sw * scale
    const dh = sh * scale
    ctx.drawImage(source, (this.backgroundCanvas.width - dw) / 2, (this.backgroundCanvas.height - dh) / 2, dw, dh)
  }

  updateMask(values: Float32Array, width: number, height: number): void {
    if (this.maskCanvas.width !== width || this.maskCanvas.height !== height) {
      this.maskCanvas.width = width
      this.maskCanvas.height = height
    }
    const image = this.maskCtx.createImageData(width, height)
    const data = image.data
    for (let i = 0; i < values.length; i += 1) {
      const v = Math.max(0, Math.min(255, Math.round(values[i] * 255)))
      const offset = i * 4
      data[offset] = v
      data[offset + 1] = v
      data[offset + 2] = v
      data[offset + 3] = 255
    }
    this.maskCtx.putImageData(image, 0, 0)
    this.hasMask = true
    this.uploadMask()
  }

  clearMask(): void {
    this.hasMask = false
  }

  private uploadMask(): void {
    const gl = this.gl
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.maskTexture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.maskCanvas)
  }

  private drawEmpty(): void {
    const gl = this.gl
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.clearColor(0.06, 0.07, 0.09, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  render(settings: VideoSettings, timeSeconds: number): void {
    if (this.disposed) return
    const gl = this.gl
    const preset = COLOR_PRESETS.find((p) => p.id === settings.preset) ?? COLOR_PRESETS[0]
    const backgroundActive = settings.bgMode === 'blur' || settings.bgMode === 'virtual'
    if (!this.video.videoWidth) {
      this.drawEmpty()
      return
    }

    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.useProgram(this.program)

    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.frameTexture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.video)

    if (this.hasMask) {
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, this.maskTexture)
    }

    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, this.backgroundTexture)
    const wantsBackground = settings.bgMode === 'virtual' || settings.bgMode === 'chroma'
    if (wantsBackground && this.backgroundKey) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.backgroundCanvas)
    }

    const canvasAspect = this.canvas.width / this.canvas.height
    const frameAspect = this.video.videoWidth / this.video.videoHeight
    const aspectFix = canvasAspect / frameAspect
    const chroma = hexToRgb01(settings.chromaColor)

    gl.uniform1f(this.uniforms.u_hasMask ?? null, this.hasMask ? 1 : 0)
    gl.uniform1f(this.uniforms.u_hasBg ?? null, wantsBackground && this.backgroundKey ? 1 : 0)
    gl.uniform1f(this.uniforms.u_flip ?? null, settings.mirror ? 1 : 0)
    gl.uniform1f(this.uniforms.u_zoom ?? null, settings.zoom)
    gl.uniform2f(this.uniforms.u_pan ?? null, settings.panX, settings.panY)
    gl.uniform1f(this.uniforms.u_aspectFix ?? null, aspectFix)
    gl.uniform1f(this.uniforms.u_brightness ?? null, (settings.brightness / 100) * (preset.brightness / 100))
    gl.uniform1f(this.uniforms.u_contrast ?? null, (settings.contrast / 100) * (preset.contrast / 100))
    gl.uniform1f(this.uniforms.u_saturation ?? null, (settings.saturation / 100) * (preset.saturation / 100))
    gl.uniform1f(this.uniforms.u_warmth ?? null, (settings.warmth / 100) + preset.warmth / 100)
    gl.uniform1f(this.uniforms.u_smoothing ?? null, settings.smoothing / 100)
    gl.uniform1i(this.uniforms.u_bgMode ?? null, backgroundActive || settings.bgMode === 'chroma' ? modeToInt(settings.bgMode) : 0)
    gl.uniform1f(this.uniforms.u_blur ?? null, settings.blur / 100)
    gl.uniform3f(this.uniforms.u_chroma ?? null, chroma[0], chroma[1], chroma[2])
    gl.uniform1f(this.uniforms.u_similarity ?? null, (settings.similarity / 100) * 0.45 + 0.02)
    gl.uniform1f(this.uniforms.u_smoothness ?? null, (settings.smoothness / 100) * 0.3 + 0.02)
    gl.uniform1f(this.uniforms.u_spill ?? null, settings.spill / 100)
    gl.uniform1f(this.uniforms.u_time ?? null, timeSeconds)

    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }

  dispose(): void {
    this.disposed = true
    this.stop()
    this.video.remove()
    const gl = this.gl
    gl.deleteTexture(this.frameTexture)
    gl.deleteTexture(this.maskTexture)
    gl.deleteTexture(this.backgroundTexture)
    gl.deleteProgram(this.program)
  }
}

function modeToInt(mode: VideoSettings['bgMode']): number {
  switch (mode) {
    case 'blur':
      return 1
    case 'virtual':
      return 2
    case 'chroma':
      return 3
    default:
      return 0
  }
}

type SegmenterInstance = {
  segmentForVideo: (
    video: HTMLVideoElement,
    timestamp: number,
  ) => { confidenceMasks?: Array<{ getAsFloat32Array: () => Float32Array; width: number; height: number; close?: () => void }> }
  close: () => void
}

export class BackgroundSegmenter {
  private segmenter: SegmenterInstance | null = null
  private loading: Promise<boolean> | null = null
  private lastRun = 0
  private failed = false

  get ready(): boolean {
    return !!this.segmenter
  }

  async init(): Promise<boolean> {
    if (this.segmenter) return true
    if (this.failed) return false
    if (this.loading) return this.loading

    this.loading = (async () => {
      try {
        const vision = await import('@mediapipe/tasks-vision')
        const attempts: Array<{ wasm: string; model: string }> = [
          { wasm: LOCAL_WASM, model: LOCAL_MODEL },
          { wasm: CDN_WASM, model: CDN_MODEL },
        ]
        for (const attempt of attempts) {
          try {
            const fileset = await vision.FilesetResolver.forVisionTasks(attempt.wasm)
            const segmenter = (await vision.ImageSegmenter.createFromOptions(fileset, {
              baseOptions: {
                modelAssetPath: attempt.model,
                delegate: 'GPU',
              },
              runningMode: 'VIDEO',
              outputConfidenceMasks: true,
              outputCategoryMask: false,
            })) as unknown as SegmenterInstance
            this.segmenter = segmenter
            return true
          } catch {
            /* try next asset source */
          }
        }
        this.failed = true
        return false
      } catch {
        this.failed = true
        return false
      } finally {
        this.loading = null
      }
    })()

    return this.loading
  }

  segment(video: HTMLVideoElement, timestampMs: number, minIntervalMs = 66): { values: Float32Array; width: number; height: number } | null {
    if (!this.segmenter || video.readyState < 2) return null
    if (timestampMs - this.lastRun < minIntervalMs) return null
    this.lastRun = timestampMs
    try {
      const result = this.segmenter.segmentForVideo(video, timestampMs)
      const mask = result.confidenceMasks?.[0]
      if (!mask) return null
      const values = mask.getAsFloat32Array()
      const width = mask.width
      const height = mask.height
      mask.close?.()
      return { values, width, height }
    } catch {
      return null
    }
  }

  close(): void {
    this.segmenter?.close()
    this.segmenter = null
  }
}
