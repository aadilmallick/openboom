type GeneratorInit = { kind?: 'video' }

/**
 * `VideoTrackGenerator` exposes its track as `.track`; the older
 * `MediaStreamTrackGenerator` *is* the track and only has `.writable`.
 */
type GeneratorLike = { track?: MediaStreamTrack; writable: WritableStream<VideoFrame> }
type GeneratorCtor = new (init?: GeneratorInit) => GeneratorLike

function generatorCtor(): GeneratorCtor | null {
  if (typeof window === 'undefined') return null
  const scope = window as unknown as {
    VideoTrackGenerator?: GeneratorCtor
    MediaStreamTrackGenerator?: GeneratorCtor
  }
  return scope.VideoTrackGenerator ?? scope.MediaStreamTrackGenerator ?? null
}

/**
 * Turns the composited canvas into a real MediaStreamTrack with explicit frame
 * timestamps (WebCodecs). Chrome exposes the older generator name, so both are
 * accepted.
 *
 * The track is a genuine `MediaStream`, so it can carry the Stage window, feed
 * `RTCPeerConnection` senders, or be handed to another same-origin window —
 * native apps still need a driver (OBS), which the Go Live guide covers.
 */
export class VirtualCamera {
  private generator: GeneratorLike | null = null
  private writer: WritableStreamDefaultWriter<VideoFrame> | null = null
  private output: MediaStreamTrack | null = null
  private stream: MediaStream | null = null
  private busy = false
  droppedFrames = 0
  framesSent = 0

  static supported(): boolean {
    return generatorCtor() !== null
  }

  get active(): boolean {
    return this.generator !== null
  }

  get track(): MediaStreamTrack | null {
    return this.output
  }

  get mediaStream(): MediaStream | null {
    return this.stream
  }

  start(): boolean {
    if (this.generator) return true
    const Ctor = generatorCtor()
    if (!Ctor) return false
    let generator: GeneratorLike
    try {
      generator = new Ctor({ kind: 'video' })
    } catch {
      return false
    }

    const track = generator.track ?? (generator as unknown as MediaStreamTrack)
    if (!track) return false

    try {
      track.contentHint = 'detail'
      this.writer = generator.writable.getWriter()
      this.stream = new MediaStream([track])
      this.stream.getVideoTracks()[0]?.addEventListener('ended', () => this.stop())
    } catch {
      this.writer?.releaseLock()
      this.writer = null
      this.stream = null
      return false
    }

    this.generator = generator
    this.output = track
    return true
  }

  /** Pushes a timestamped frame; drops the frame when the consumer is behind. */
  push(canvas: CanvasImageSource, timestampMs: number, durationMs = 1000 / 30): void {
    if (!this.writer) return
    if (this.busy) {
      this.droppedFrames += 1
      return
    }
    let frame: VideoFrame
    try {
      frame = new VideoFrame(canvas, {
        timestamp: Math.round(timestampMs * 1000),
        duration: Math.round(durationMs * 1000),
      })
    } catch {
      return
    }
    this.busy = true
    this.framesSent += 1
    void this.writer
      .write(frame)
      .catch(() => undefined)
      .finally(() => {
        this.busy = false
        frame.close()
      })
  }

  stop(): void {
    try {
      void this.writer?.close().catch(() => undefined)
    } catch {
      /* already closed */
    }
    this.writer?.releaseLock()
    try {
      this.output?.stop()
    } catch {
      /* already ended */
    }
    this.writer = null
    this.generator = null
    this.output = null
    this.stream = null
    this.busy = false
  }
}
