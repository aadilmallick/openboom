import {
  AudioBufferSource,
  CanvasSource,
  MediaStreamAudioTrackSource,
  Mp4OutputFormat,
  Output,
  Quality,
  StreamTarget,
  WebMOutputFormat,
  getEncodableAudioCodecs,
  getEncodableVideoCodecs,
  type AudioCodec,
  type VideoCodec,
} from 'mediabunny'

export type RecorderCaps = {
  container: 'mp4' | 'webm'
  videoCodec: VideoCodec
  audioCodec: AudioCodec | null
  extension: 'mp4' | 'webm'
  mimeType: string
  label: string
  hardware: boolean
}

const VIDEO_CANDIDATES: VideoCodec[] = ['avc', 'vp9', 'vp8', 'av1']

export async function detectRecorderCaps(): Promise<RecorderCaps> {
  if (typeof VideoEncoder === 'undefined') {
    throw new Error('This browser cannot encode video (WebCodecs unavailable)')
  }
  const videoCodecs = await getEncodableVideoCodecs(VIDEO_CANDIDATES, {
    width: 1920,
    height: 1080,
    frameRate: 30,
    quality: new Quality({ bitrate: 8_000_000 }),
  })

  const videoCodec = VIDEO_CANDIDATES.find((codec) => videoCodecs.includes(codec))
  if (!videoCodec) {
    throw new Error('No supported video encoder was found in this browser')
  }

  const container: 'mp4' | 'webm' = videoCodec === 'vp8' || videoCodec === 'vp9' ? 'webm' : 'mp4'
  const audioCandidates: AudioCodec[] = container === 'mp4' ? ['aac', 'opus'] : ['opus', 'vorbis']
  const audioCodecs = await getEncodableAudioCodecs(audioCandidates, {
    numberOfChannels: 2,
    sampleRate: 48000,
    quality: new Quality({ bitrate: 128_000 }),
  })
  const audioCodec = audioCandidates.find((codec) => audioCodecs.includes(codec)) ?? null

  const labels: Record<string, string> = {
    avc: 'H.264',
    vp9: 'VP9',
    vp8: 'VP8',
    av1: 'AV1',
  }
  const audioLabels: Record<string, string> = { aac: 'AAC', opus: 'Opus', vorbis: 'Vorbis' }

  return {
    container,
    videoCodec,
    audioCodec,
    extension: container,
    mimeType: container === 'mp4' ? 'video/mp4' : 'video/webm',
    label: `${labels[videoCodec] ?? videoCodec}${audioCodec ? ` · ${audioLabels[audioCodec] ?? audioCodec}` : ''}`,
    hardware: videoCodec === 'avc',
  }
}

export type RecorderStartOptions = {
  canvas: HTMLCanvasElement
  writable: FileSystemWritableFileStream
  caps: RecorderCaps
  audioTrack?: MediaStreamTrack | null
  fps: number
}

export class Recorder {
  private output: Output | null = null
  private videoSource: CanvasSource | null = null
  private audioBufferSource: AudioBufferSource | null = null
  private audioTrackSource: MediaStreamAudioTrackSource | null = null
  private writable: FileSystemWritableFileStream | null = null
  private inFlight = false
  private dropped = 0
  paused = false
  caps: RecorderCaps | null = null
  readonly frameDuration: number
  private useAudioBuffers = false

  constructor(fps = 30) {
    this.frameDuration = 1 / fps
  }

  async start(options: RecorderStartOptions): Promise<void> {
    this.caps = options.caps
    this.writable = options.writable
    const format =
      options.caps.container === 'mp4' ? new Mp4OutputFormat({ fastStart: false }) : new WebMOutputFormat()
    const target = new StreamTarget(
      options.writable as unknown as WritableStream<{ type: 'write'; data: Uint8Array<ArrayBuffer>; position: number }>,
      { chunked: true, chunkSize: 4 * 1024 * 1024 },
    )

    const output = new Output({ format, target })
    this.output = output

    const videoSource = new CanvasSource(options.canvas, {
      codec: options.caps.videoCodec,
      quality: new Quality({ bitrate: 8_000_000 }),
      keyFrameInterval: 1.5,
    })
    this.videoSource = videoSource
    output.addVideoTrack(videoSource, { frameRate: 1 / this.frameDuration })

    if (options.audioTrack && options.caps.audioCodec) {
      if (AudioPumpSupported()) {
        this.useAudioBuffers = true
        this.audioBufferSource = new AudioBufferSource(
          { codec: options.caps.audioCodec, quality: new Quality({ bitrate: 128_000 }) },
          { startTimestamp: 0 },
        )
        output.addAudioTrack(this.audioBufferSource)
      } else {
        this.audioTrackSource = new MediaStreamAudioTrackSource(options.audioTrack as never, {
          codec: options.caps.audioCodec,
          quality: new Quality({ bitrate: 128_000 }),
        })
        output.addAudioTrack(this.audioTrackSource)
      }
    }

    await output.start()
  }

  get acceptsAudioBuffers(): boolean {
    return this.useAudioBuffers
  }

  capture(timestampSeconds: number): void {
    if (this.paused || !this.videoSource) return
    if (this.inFlight) {
      this.dropped += 1
      return
    }
    this.inFlight = true
    this.videoSource
      .add(timestampSeconds, this.frameDuration)
      .catch(() => undefined)
      .finally(() => {
        this.inFlight = false
      })
  }

  async pushAudio(buffer: AudioBuffer): Promise<void> {
    if (this.paused || !this.audioBufferSource) return
    await this.audioBufferSource.add(buffer)
  }

  pause(): void {
    this.paused = true
    this.audioTrackSource?.pause()
  }

  resume(): void {
    this.paused = false
    this.audioTrackSource?.resume()
  }

  async stop(): Promise<{ droppedFrames: number }> {
    if (!this.output) return { droppedFrames: this.dropped }
    await this.output.finalize()
    this.output = null
    try {
      await this.writable?.close()
    } catch {
      /* the stream may already be closed by the target */
    }
    this.writable = null
    return { droppedFrames: this.dropped }
  }

  async cancel(): Promise<void> {
    try {
      await this.output?.cancel()
    } catch {
      /* already finalized */
    }
    try {
      await this.writable?.close()
    } catch {
      /* already closed */
    }
    this.output = null
    this.writable = null
  }
}

function AudioPumpSupported(): boolean {
  return typeof window !== 'undefined' && 'MediaStreamTrackProcessor' in window
}
