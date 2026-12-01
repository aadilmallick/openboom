export type AudioLevels = { mic: number; system: number }

export class AudioMixer {
  private ctx: AudioContext | null = null
  private micStream: MediaStream | null = null
  private systemStream: MediaStream | null = null
  private micSource: MediaStreamAudioSourceNode | null = null
  private systemSource: MediaStreamAudioSourceNode | null = null
  private micGain: GainNode | null = null
  private systemGain: GainNode | null = null
  private master: GainNode | null = null
  private destination: MediaStreamAudioDestinationNode | null = null
  private micAnalyser: AnalyserNode | null = null
  private systemAnalyser: AnalyserNode | null = null
  private micBuffer: Float32Array = new Float32Array(1024)
  private systemBuffer: Float32Array = new Float32Array(1024)
  private muted = false

  get context(): AudioContext | null {
    return this.ctx
  }

  get mixedTrack(): MediaStreamTrack | null {
    return this.destination?.stream.getAudioTracks()[0] ?? null
  }

  get micLive(): boolean {
    return !!this.micStream
  }

  get mutedState(): boolean {
    return this.muted
  }

  async ensureContext(): Promise<AudioContext> {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      this.ctx = new Ctor({ sampleRate: 48000, latencyHint: 'interactive' })
      this.master = this.ctx.createGain()
      this.master.gain.value = 1
      this.destination = this.ctx.createMediaStreamDestination()
      this.master.connect(this.destination)
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => undefined)
    }
    return this.ctx
  }

  async startMic(deviceId?: string): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone capture is not supported in this browser')
    }
    const ctx = await this.ensureContext()
    this.stopMic()
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        ...(deviceId && deviceId !== 'default' ? { deviceId: { exact: deviceId } } : {}),
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    })
    this.micStream = stream
    this.micSource = ctx.createMediaStreamSource(stream)
    this.micGain = ctx.createGain()
    this.micGain.gain.value = this.muted ? 0 : 1
    this.micAnalyser = ctx.createAnalyser()
    this.micAnalyser.fftSize = 1024
    this.micSource.connect(this.micGain)
    this.micGain.connect(this.master!)
    this.micGain.connect(this.micAnalyser)
  }

  stopMic(): void {
    if (this.micStream) {
      for (const track of this.micStream.getTracks()) track.stop()
      this.micStream = null
    }
    this.micSource?.disconnect()
    this.micGain?.disconnect()
    this.micAnalyser?.disconnect()
    this.micSource = null
    this.micGain = null
    this.micAnalyser = null
  }

  async attachSystemAudio(stream: MediaStream | null): Promise<void> {
    this.systemStream = stream
    const tracks = stream?.getAudioTracks() ?? []
    if (tracks.length === 0) return
    const ctx = await this.ensureContext()
    this.systemSource?.disconnect()
    this.systemSource = ctx.createMediaStreamSource(new MediaStream(tracks))
    this.systemGain = ctx.createGain()
    this.systemGain.gain.value = 0.9
    this.systemAnalyser = ctx.createAnalyser()
    this.systemAnalyser.fftSize = 1024
    this.systemSource.connect(this.systemGain)
    this.systemGain.connect(this.master!)
    this.systemGain.connect(this.systemAnalyser)
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    if (this.micGain && this.ctx) {
      this.micGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.02)
    }
  }

  setMicGain(value: number): void {
    if (this.micGain && this.ctx && !this.muted) {
      this.micGain.gain.setTargetAtTime(value, this.ctx.currentTime, 0.02)
    }
  }

  setSystemGain(value: number): void {
    if (this.systemGain && this.ctx) {
      this.systemGain.gain.setTargetAtTime(value, this.ctx.currentTime, 0.02)
    }
  }

  levels(): AudioLevels {
    return {
      mic: this.readLevel(this.micAnalyser, this.micBuffer),
      system: this.readLevel(this.systemAnalyser, this.systemBuffer),
    }
  }

  private readLevel(analyser: AnalyserNode | null, buffer: Float32Array): number {
    if (!analyser) return 0
    analyser.getFloatTimeDomainData(buffer as Float32Array<ArrayBuffer>)
    let peak = 0
    for (let i = 0; i < buffer.length; i += 1) {
      const value = Math.abs(buffer[i])
      if (value > peak) peak = value
    }
    return Math.min(1, peak * 2.4)
  }

  dispose(): void {
    this.stopMic()
    this.systemSource?.disconnect()
    this.destination?.disconnect()
    this.master?.disconnect()
    this.ctx?.close().catch(() => undefined)
    this.ctx = null
  }
}
