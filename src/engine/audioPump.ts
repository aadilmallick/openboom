type AudioDataLike = {
  numberOfFrames: number
  numberOfChannels: number
  sampleRate: number
  copyTo: (destination: Float32Array, options: { planeIndex: number; format: 'f32-planar' }) => void
  close: () => void
}

type TrackProcessorLike = {
  readable: ReadableStream<AudioDataLike>
}

type TrackProcessorCtor = new (init: { track: MediaStreamTrack }) => TrackProcessorLike

/**
 * Pulls audio frames out of the mixed stream so the recorder can decide exactly
 * which samples land in the take. Pausing therefore produces a truly seamless
 * clip instead of a silent gap that would desync audio from video.
 */
export class AudioPump {
  private reader: ReadableStreamDefaultReader<AudioDataLike> | null = null
  private stopped = false
  private active = true
  private ctx: AudioContext
  private chain: Promise<void> = Promise.resolve()

  constructor(
    track: MediaStreamTrack,
    context: AudioContext,
    private onBuffer: (buffer: AudioBuffer) => Promise<void> | void,
  ) {
    this.ctx = context
    const Processor = (window as unknown as { MediaStreamTrackProcessor?: TrackProcessorCtor }).MediaStreamTrackProcessor
    if (!Processor) {
      throw new Error('MediaStreamTrackProcessor is unavailable in this browser')
    }
    const processor = new Processor({ track })
    this.reader = processor.readable.getReader()
  }

  static supported(): boolean {
    return typeof window !== 'undefined' && 'MediaStreamTrackProcessor' in window
  }

  start(): void {
    void this.pump()
  }

  pause(): void {
    this.active = false
  }

  resume(): void {
    this.active = true
  }

  private async pump(): Promise<void> {
    const reader = this.reader
    if (!reader) return
    while (!this.stopped) {
      let chunk: ReadableStreamReadResult<AudioDataLike>
      try {
        chunk = await reader.read()
      } catch {
        break
      }
      if (chunk.done || !chunk.value) break
      const data = chunk.value
      if (!this.active) {
        data.close()
        continue
      }
      const frames = data.numberOfFrames
      const channels = Math.max(1, Math.min(2, data.numberOfChannels))
      const planes: Float32Array<ArrayBuffer>[] = []
      for (let channel = 0; channel < channels; channel += 1) {
        const plane = new Float32Array(new ArrayBuffer(frames * 4))
        try {
          data.copyTo(plane, { planeIndex: channel, format: 'f32-planar' })
        } catch {
          plane.fill(0)
        }
        planes.push(plane)
      }
      const sampleRate = data.sampleRate || this.ctx.sampleRate
      data.close()

      const buffer = this.ctx.createBuffer(channels, frames, sampleRate)
      for (let channel = 0; channel < channels; channel += 1) {
        buffer.copyToChannel(planes[channel], channel)
      }
      this.chain = this.chain
        .then(() => this.onBuffer(buffer))
        .catch(() => undefined)
      await this.chain
    }
  }

  async stop(): Promise<void> {
    this.stopped = true
    try {
      await this.reader?.cancel()
    } catch {
      /* reader already closed */
    }
    this.reader = null
    await this.chain.catch(() => undefined)
  }
}
