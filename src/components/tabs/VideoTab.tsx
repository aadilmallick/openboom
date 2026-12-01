import { useRef, useState } from 'react'
import { AudioLines, Camera, RotateCcw, ScanFace, SlidersHorizontal, Sparkles, Upload, Video } from 'lucide-react'
import { engine } from '../../engine/StudioEngine'
import { BACKGROUND_MODES, COLOR_PRESETS, VIRTUAL_BACKGROUNDS } from '../../lib/options'
import { useDevices } from '../../hooks/useDevices'
import { useAssetUrl } from '../../hooks/useAssetUrl'
import { uploadAsset } from '../../storage/assets'
import { useRuntimeStore } from '../../store/useRuntimeStore'
import { useStudioStore } from '../../store/useStudioStore'
import { Chip, Meter, Section, Segmented, Slider, Toggle } from '../ui'

export function VideoTab() {
  const video = useStudioStore((state) => state.video)
  const setVideo = useStudioStore((state) => state.setVideo)
  const camera = useRuntimeStore((state) => state.camera)
  const camError = useRuntimeStore((state) => state.camError)
  const mic = useRuntimeStore((state) => state.mic)
  const micError = useRuntimeStore((state) => state.micError)
  const seg = useRuntimeStore((state) => state.seg)
  const roughMask = useRuntimeStore((state) => state.roughMask)
  const micLevel = useRuntimeStore((state) => state.micLevel)
  const systemLevel = useRuntimeStore((state) => state.systemLevel)
  const micMuted = useRuntimeStore((state) => state.micMuted)
  const toast = useRuntimeStore((state) => state.toast)
  const { cameras, microphones } = useDevices()
  const [micGain, setMicGain] = useState(1)
  const [systemGain, setSystemGain] = useState(0.9)
  const fileRef = useRef<HTMLInputElement>(null)
  const backgroundUrl = useAssetUrl(video.bgAssetId)

  const cameraChip =
    camera === 'live' ? (
      <Chip tone="ok">Live</Chip>
    ) : camera === 'starting' ? (
      <Chip tone="brand">Starting…</Chip>
    ) : camera === 'denied' ? (
      <Chip tone="warn">Blocked</Chip>
    ) : camera === 'error' ? (
      <Chip tone="live">Error</Chip>
    ) : (
      <Chip>Off</Chip>
    )

  const handleBackgroundUpload = async (file: File | undefined) => {
    if (!file) return
    const id = await uploadAsset('background', file)
    setVideo({ bgAssetId: id, bgMode: 'virtual' })
    toast('Custom background saved locally', 'success')
  }

  return (
    <div className="space-y-7">
      <Section title="Camera" icon={<Camera className="size-3.5" />} action={cameraChip}>
        <label className="block space-y-1.5">
          <span className="label block">Device</span>
          <select
            className="field appearance-none"
            value={video.deviceId}
            aria-label="Camera device"
            data-testid="camera-select"
            onChange={(event) => void engine.switchCamera(event.target.value)}
          >
            {cameras.map((device) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label}
              </option>
            ))}
          </select>
        </label>
        {camError ? (
          <p className="rounded-lg border border-live-500/25 bg-live-500/10 px-2.5 py-2 text-[11px] text-live-300">
            {camError}
          </p>
        ) : null}
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-sm flex-1"
            onClick={() => void engine.startCamera()}
            data-testid="camera-restart"
          >
            <RotateCcw className="size-3.5" />
            {camera === 'live' ? 'Restart camera' : 'Start camera'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => engine.stopCamera()}
            disabled={camera === 'idle'}
          >
            <Video className="size-3.5" />
            Stop
          </button>
        </div>
        <p className="text-[10.5px] leading-relaxed text-ink-500">
          Enhancement runs on the GPU at 1080p. In Chrome on macOS, camera access is remembered per origin.
        </p>
      </Section>

      <Section title="Background" icon={<Sparkles className="size-3.5" />}>
        <Segmented
          label="Background mode"
          testId="bg-mode"
          options={BACKGROUND_MODES}
          value={video.bgMode}
          onChange={(mode) => setVideo({ bgMode: mode })}
        />

        {video.bgMode === 'blur' ? (
          <div className="space-y-2">
            <Slider
              label="Blur intensity"
              value={video.blur}
              min={0}
              max={100}
              onChange={(blur) => setVideo({ blur })}
              format={(value) => `${value}%`}
              testId="blur-slider"
            />
            <SegNote seg={seg} rough={roughMask} />
          </div>
        ) : null}

        {video.bgMode === 'virtual' ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              {VIRTUAL_BACKGROUNDS.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => setVideo({ bgId: bg.id, bgAssetId: null })}
                  aria-pressed={video.bgId === bg.id && video.bgAssetId == null}
                  aria-label={`Background: ${bg.label}`}
                  data-testid={`virtual-bg-${bg.id}`}
                  className={
                    video.bgId === bg.id && video.bgAssetId == null
                      ? 'h-12 rounded-lg border border-brand-400/80 ring-2 ring-brand-500/25'
                      : 'h-12 rounded-lg border border-white/10 hover:border-white/25'
                  }
                  style={{ background: `linear-gradient(135deg, ${bg.colors.join(', ')})` }}
                />
              ))}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              data-testid="background-file"
              onChange={(event) => void handleBackgroundUpload(event.target.files?.[0])}
            />
            <div className="flex items-center gap-2">
              <button type="button" className="btn btn-sm flex-1" onClick={() => fileRef.current?.click()}>
                <Upload className="size-3.5" />
                Upload wallpaper
              </button>
              {video.bgAssetId != null && backgroundUrl ? (
                <img
                  src={backgroundUrl}
                  alt="Custom background"
                  className="size-9 rounded-lg border border-white/15 object-cover"
                />
              ) : null}
            </div>
            <SegNote seg={seg} rough={roughMask} />
          </div>
        ) : null}

        {video.bgMode === 'chroma' ? (
          <div className="space-y-2.5">
            <div className="row">
              <span className="text-[11px] text-ink-300">Key colour</span>
              <input
                type="color"
                value={video.chromaColor}
                aria-label="Chroma key colour"
                data-testid="chroma-color"
                onChange={(event) => setVideo({ chromaColor: event.target.value })}
                className="h-8 w-14 rounded-lg"
              />
            </div>
            <Slider
              label="Similarity"
              value={video.similarity}
              min={0}
              max={100}
              onChange={(similarity) => setVideo({ similarity })}
              format={(value) => `${value}%`}
            />
            <Slider
              label="Edge softness"
              value={video.smoothness}
              min={0}
              max={100}
              onChange={(smoothness) => setVideo({ smoothness })}
              format={(value) => `${value}%`}
            />
            <Slider
              label="Spill suppression"
              value={video.spill}
              min={0}
              max={100}
              onChange={(spill) => setVideo({ spill })}
              format={(value) => `${value}%`}
            />
            <p className="text-[10.5px] leading-relaxed text-ink-500">
              Chroma keying keeps the alpha channel, so the Overlay layout can drop a cut-out presenter onto your screen.
            </p>
          </div>
        ) : null}
      </Section>

      <Section
        title="Look"
        icon={<SlidersHorizontal className="size-3.5" />}
        action={
          <button
            type="button"
            className="text-[10px] font-medium text-ink-400 transition hover:text-white"
            onClick={() =>
              setVideo({ brightness: 100, contrast: 100, saturation: 100, warmth: 0, smoothing: 30, preset: 'natural' })
            }
          >
            Reset
          </button>
        }
      >
        <div className="grid grid-cols-3 gap-1.5">
          {COLOR_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                setVideo({
                  preset: preset.id,
                  brightness: preset.brightness,
                  contrast: preset.contrast,
                  saturation: preset.saturation,
                  warmth: preset.warmth,
                })
              }
              aria-pressed={video.preset === preset.id}
              data-testid={`preset-${preset.id}`}
              className={
                video.preset === preset.id
                  ? 'rounded-lg border border-brand-400/60 bg-brand-500/15 px-2 py-1.5 text-[10px] font-medium text-brand-100'
                  : 'rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5 text-[10px] font-medium text-ink-400 hover:border-white/20 hover:text-ink-100'
              }
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div className="space-y-2.5 pt-1">
          <Slider label="Brightness" value={video.brightness} min={60} max={140} onChange={(brightness) => setVideo({ brightness })} format={(v) => `${v}%`} />
          <Slider label="Contrast" value={video.contrast} min={60} max={150} onChange={(contrast) => setVideo({ contrast })} format={(v) => `${v}%`} />
          <Slider label="Saturation" value={video.saturation} min={0} max={180} onChange={(saturation) => setVideo({ saturation })} format={(v) => `${v}%`} />
          <Slider label="Warmth" value={video.warmth} min={-60} max={60} onChange={(warmth) => setVideo({ warmth })} format={(v) => `${v > 0 ? '+' : ''}${v}`} />
          <Slider label="Skin smoothing" value={video.smoothing} min={0} max={100} onChange={(smoothing) => setVideo({ smoothing })} format={(v) => `${v}%`} testId="smoothing-slider" />
        </div>
      </Section>

      <Section title="Framing" icon={<ScanFace className="size-3.5" />}>
        <div className="space-y-2.5">
          <Slider label="Digital zoom" value={video.zoom} min={1} max={2.5} step={0.01} onChange={(zoom) => setVideo({ zoom })} format={(v) => `${v.toFixed(2)}×`} />
          <Slider label="Pan X" value={video.panX} min={-1} max={1} step={0.02} onChange={(panX) => setVideo({ panX })} format={(v) => v.toFixed(2)} />
          <Slider label="Pan Y" value={video.panY} min={-1} max={1} step={0.02} onChange={(panY) => setVideo({ panY })} format={(v) => v.toFixed(2)} />
        </div>
        <Toggle
          label="Mirror camera"
          hint="Matches how you expect to see yourself; viewers see the same frame."
          checked={video.mirror}
          onChange={(mirror) => setVideo({ mirror })}
          testId="mirror-toggle"
        />
      </Section>

      <Section
        title="Audio"
        icon={<AudioLines className="size-3.5" />}
        action={
          mic === 'live' ? (
            <Chip tone="ok">Mic live</Chip>
          ) : mic === 'error' ? (
            <Chip tone="live">Error</Chip>
          ) : (
            <Chip>Idle</Chip>
          )
        }
      >
        <label className="block space-y-1.5">
          <span className="label block">Microphone</span>
          <select
            className="field appearance-none"
            value={video.microphoneId}
            aria-label="Microphone device"
            data-testid="mic-select"
            onChange={(event) => {
              setVideo({ microphoneId: event.target.value })
              void engine.startMic()
            }}
          >
            {microphones.map((device) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label}
              </option>
            ))}
          </select>
        </label>
        {micError ? (
          <p className="rounded-lg border border-live-500/25 bg-live-500/10 px-2.5 py-2 text-[11px] text-live-300">{micError}</p>
        ) : null}
        <div className="space-y-2 rounded-xl border border-white/[0.06] bg-ink-900/50 px-2.5 py-2">
          <Meter level={micLevel} label="Mic" />
          <Meter level={systemLevel} label="System" />
        </div>
        <Toggle
          label="Mute microphone"
          checked={micMuted}
          onChange={(muted) => engine.setMicMuted(muted)}
          testId="mute-toggle"
        />
        <Slider label="Mic level" value={micGain} min={0} max={2} step={0.05} onChange={(value) => { setMicGain(value); engine.audio.setMicGain(value) }} format={(v) => `${Math.round(v * 100)}%`} />
        <Slider label="System audio level" value={systemGain} min={0} max={1.5} step={0.05} onChange={(value) => { setSystemGain(value); engine.audio.setSystemGain(value) }} format={(v) => `${Math.round(v * 100)}%`} />
        <button type="button" className="btn btn-sm w-full" onClick={() => void engine.startMic()}>
          <AudioLines className="size-3.5" />
          {mic === 'live' ? 'Restart microphone' : 'Start microphone'}
        </button>
      </Section>
    </div>
  )
}

function SegNote({ seg, rough }: { seg: string; rough: boolean }) {
  if (seg === 'ready' && !rough) {
    return <p className="text-[10px] font-medium text-emerald-300/90">On-device segmentation running on the GPU.</p>
  }
  if (seg === 'loading') {
    return <p className="text-[10px] font-medium text-amber-300/90">Loading the segmentation model…</p>
  }
  if (seg === 'unavailable' || rough) {
    return (
      <p className="text-[10px] leading-relaxed text-amber-300/80">
        AI model unavailable — falling back to a soft elliptical mask. Run <span className="font-mono">npm run setup:assets</span>{' '}
        to bundle the model for full-quality cut-outs.
      </p>
    )
  }
  return null
}
