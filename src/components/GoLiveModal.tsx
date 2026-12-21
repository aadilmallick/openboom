import { Camera, ExternalLink, MonitorUp, Radio, Video, X } from 'lucide-react'
import { engine } from '../engine/StudioEngine'
import { VirtualCamera } from '../engine/VirtualCamera'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { useRuntimeStore } from '../store/useRuntimeStore'

export function GoLiveModal() {
  const modal = useRuntimeStore((state) => state.modal)
  const setModal = useRuntimeStore((state) => state.setModal)
  const toast = useRuntimeStore((state) => state.toast)
  const cameraTrack = useRuntimeStore((state) => state.cameraTrack)
  const supported = VirtualCamera.supported()
  const trapRef = useFocusTrap<HTMLDivElement>(modal === 'golive')

  if (modal !== 'golive') return null

  const openStage = () => {
    engine.openStage()
    toast('Stage window opened — share it in your call', 'success')
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Go live" data-testid="golive-modal">
      <div className="modal-panel max-w-2xl" ref={trapRef} tabIndex={-1}>
        <header className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300">
              <Radio className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-white">Go live in any call</h2>
              <p className="text-[11px] text-ink-500">Two zero-cost paths — no kernel extensions, no drivers</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={() => setModal('none')} aria-label="Close go live guide">
            <X className="size-4" />
          </button>
        </header>

        <div className="space-y-3 p-5">
          <article className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-brand-500/15 text-brand-300">
                <MonitorUp className="size-3.5" />
              </span>
              <h3 className="text-[13px] font-semibold text-white">1 · Instant window share</h3>
              <span className="chip ml-auto border-emerald-400/25 bg-emerald-400/10 text-emerald-300">Zero setup</span>
            </div>
            <ol className="mt-3 space-y-1.5 text-[11.5px] leading-relaxed text-ink-400">
              <li className="flex gap-2">
                <span className="font-mono text-ink-500">1</span>
                Click <span className="text-ink-100">Open Stage Window</span> — a chromeless 16:9 output appears, showing the
                exact unmirrored composite.
              </li>
              <li className="flex gap-2">
                <span className="font-mono text-ink-500">2</span>
                In Zoom, Meet or Teams choose <span className="text-ink-100">Share → Window</span> and pick{' '}
                <span className="text-ink-100">OpenBoom Stage</span>.
              </li>
              <li className="flex gap-2">
                <span className="font-mono text-ink-500">3</span>
                Present with the floating remote. Your layouts, zoom, reactions and timer all render live in the shared
                window.
              </li>
            </ol>
            <button type="button" className="btn btn-sm btn-primary mt-3" onClick={openStage} data-testid="golive-open-stage">
              <ExternalLink className="size-3.5" />
              Open Stage Window
            </button>
          </article>

          <article className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-amber-400/15 text-amber-300">
                <Camera className="size-3.5" />
              </span>
              <h3 className="text-[13px] font-semibold text-white">2 · Virtual camera via OBS</h3>
              <span className="chip ml-auto border-amber-400/25 bg-amber-400/10 text-amber-300">Signed by OBS</span>
            </div>
            <ol className="mt-3 space-y-1.5 text-[11.5px] leading-relaxed text-ink-400">
              <li className="flex gap-2">
                <span className="font-mono text-ink-500">1</span>
                Open the Stage Window and add a <span className="text-ink-100">Window Capture</span> source in free OBS Studio.
              </li>
              <li className="flex gap-2">
                <span className="font-mono text-ink-500">2</span>
                Click <span className="text-ink-100">Start Virtual Camera</span> in OBS.
              </li>
              <li className="flex gap-2">
                <span className="font-mono text-ink-500">3</span>
                Select <span className="text-ink-100">OBS Virtual Camera</span> as your camera in any app. No Apple Developer
                account needed — OBS ships the signed extension.
              </li>
            </ol>
          </article>

          <div className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-ink-950/60 px-3 py-2.5 text-[10.5px] leading-relaxed text-ink-500">
            <Video className="mt-0.5 size-3.5 shrink-0" />
            The Stage window is a confidence monitor too: because it receives the composited output, it shows exactly what
            other people see — never a mirrored self-view.
          </div>

          <article className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-sky-400/15 text-sky-300">
                <Camera className="size-3.5" />
              </span>
              <h3 className="text-[13px] font-semibold text-white">3 · OpenBoom Camera track</h3>
              <span className="chip ml-auto border-sky-400/25 bg-sky-400/10 text-sky-300">
                {supported ? 'Chrome' : 'Unavailable'}
              </span>
            </div>
            <p className="mt-3 text-[11.5px] leading-relaxed text-ink-400">
              A real <span className="text-ink-100">1080p MediaStreamTrack</span> generated from the composite with
              WebCodecs timestamps. Feed it to an <span className="text-ink-100">RTCPeerConnection</span>, a
              MediaRecorder, or any same-origin window — native apps still need the OBS step above for the moment, since
              macOS only lets signed drivers register a system camera.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => engine.setCameraTrack(!cameraTrack)}
                disabled={!supported}
                data-testid="camera-track-toggle"
                aria-pressed={cameraTrack}
              >
                <Camera className="size-3.5" />
                {cameraTrack ? 'Stop camera track' : 'Start camera track'}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => engine.openCameraPreview()}
                disabled={!supported}
                data-testid="camera-track-preview"
              >
                <ExternalLink className="size-3.5" />
                Preview track
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  )
}
