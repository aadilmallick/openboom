import { create } from 'zustand'
import type { TabId } from '../lib/options'

export type CameraStatus = 'idle' | 'starting' | 'live' | 'denied' | 'error'
export type ScreenStatus = 'idle' | 'starting' | 'live' | 'error'
export type MicStatus = 'idle' | 'starting' | 'live' | 'error'
export type SegStatus = 'off' | 'loading' | 'ready' | 'unavailable'
export type RecordingStatus = 'idle' | 'starting' | 'recording' | 'paused' | 'finalizing'
export type ModalId = 'none' | 'recordings' | 'trim' | 'golive' | 'shortcuts'

export type RecordingMeta = {
  id: string
  title: string
  durationSec: number
  sizeBytes: number
  createdAt: number
  fileName: string
  mimeType: string
  extension: 'mp4' | 'webm'
  clips: number[]
  thumbnail: string
  hasAudio: boolean
  videoCodec: string
}

export type Toast = { id: number; tone: 'info' | 'success' | 'error'; message: string }

type RuntimeState = {
  camera: CameraStatus
  camError: string | null
  mic: MicStatus
  micError: string | null
  screen: ScreenStatus
  screenError: string | null
  seg: SegStatus
  roughMask: boolean
  recording: RecordingStatus
  recordElapsed: number
  clips: number[]
  recordings: RecordingMeta[]
  activeRecordingId: string | null
  trimTarget: RecordingMeta | null
  modal: ModalId
  inspectorOpen: boolean
  tab: TabId
  remoteOpen: boolean
  stageOpen: boolean
  fps: 30 | 60
  renderMode: 'raf' | 'worker'
  storage: { usage: number; quota: number }
  timerRemaining: number
  timerRunning: boolean
  micMuted: boolean
  micLevel: number
  systemLevel: number
  toasts: Toast[]

  setCamera: (status: CameraStatus, error?: string | null) => void
  setMic: (status: MicStatus, error?: string | null) => void
  setScreen: (status: ScreenStatus, error?: string | null) => void
  setSeg: (status: SegStatus, rough?: boolean) => void
  setRecording: (status: RecordingStatus) => void
  setRecordElapsed: (seconds: number) => void
  addClip: (at: number) => void
  clearClips: () => void
  setRecordings: (items: RecordingMeta[]) => void
  upsertRecording: (item: RecordingMeta) => void
  removeRecording: (id: string) => void
  setActiveRecording: (id: string | null) => void
  openTrim: (item: RecordingMeta | null) => void
  setModal: (modal: ModalId) => void
  setInspectorOpen: (open: boolean) => void
  setTab: (tab: TabId) => void
  setRemoteOpen: (open: boolean) => void
  setStageOpen: (open: boolean) => void
  setFps: (fps: 30 | 60) => void
  setRenderMode: (mode: 'raf' | 'worker') => void
  setStorage: (usage: number, quota: number) => void
  setTimerRemaining: (seconds: number) => void
  setTimerRunning: (running: boolean) => void
  setMicMuted: (muted: boolean) => void
  setLevels: (mic: number, system: number) => void
  toast: (message: string, tone?: Toast['tone']) => void
  dismissToast: (id: number) => void
  resetRuntime: () => void
}

let toastId = 0

export const useRuntimeStore = create<RuntimeState>((set) => ({
  camera: 'idle',
  camError: null,
  mic: 'idle',
  micError: null,
  screen: 'idle',
  screenError: null,
  seg: 'off',
  roughMask: false,
  recording: 'idle',
  recordElapsed: 0,
  clips: [],
  recordings: [],
  activeRecordingId: null,
  trimTarget: null,
  modal: 'none',
  inspectorOpen: true,
  tab: 'video',
  remoteOpen: false,
  stageOpen: false,
  fps: 30,
  renderMode: 'raf',
  storage: { usage: 0, quota: 0 },
  timerRemaining: 300,
  timerRunning: false,
  micMuted: false,
  micLevel: 0,
  systemLevel: 0,
  toasts: [],

  setCamera: (camera, camError = null) => set({ camera, camError }),
  setMic: (mic, micError = null) => set({ mic, micError }),
  setScreen: (screen, screenError = null) => set({ screen, screenError }),
  setSeg: (seg, roughMask = false) => set({ seg, roughMask }),
  setRecording: (recording) => set({ recording }),
  setRecordElapsed: (recordElapsed) => set({ recordElapsed }),
  addClip: (at) => set((s) => ({ clips: [...s.clips, at] })),
  clearClips: () => set({ clips: [] }),
  setRecordings: (recordings) => set({ recordings }),
  upsertRecording: (item) =>
    set((s) => ({
      recordings: [item, ...s.recordings.filter((r) => r.id !== item.id)],
    })),
  removeRecording: (id) => set((s) => ({ recordings: s.recordings.filter((r) => r.id !== id) })),
  setActiveRecording: (activeRecordingId) => set({ activeRecordingId }),
  openTrim: (trimTarget) => set({ trimTarget, modal: trimTarget ? 'trim' : 'none' }),
  setModal: (modal) => set({ modal }),
  setInspectorOpen: (inspectorOpen) => set({ inspectorOpen }),
  setTab: (tab) => set({ tab }),
  setRemoteOpen: (remoteOpen) => set({ remoteOpen }),
  setStageOpen: (stageOpen) => set({ stageOpen }),
  setFps: (fps) => set({ fps }),
  setRenderMode: (renderMode) => set({ renderMode }),
  setStorage: (usage, quota) => set({ storage: { usage, quota } }),
  setTimerRemaining: (timerRemaining) => set({ timerRemaining }),
  setTimerRunning: (timerRunning) => set({ timerRunning }),
  setMicMuted: (micMuted) => set({ micMuted }),
  setLevels: (micLevel, systemLevel) => set({ micLevel, systemLevel }),
  toast: (message, tone = 'info') =>
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id: ++toastId, tone, message }] })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  resetRuntime: () =>
    set({
      camera: 'idle',
      camError: null,
      mic: 'idle',
      micError: null,
      screen: 'idle',
      screenError: null,
      recording: 'idle',
      recordElapsed: 0,
      clips: [],
      activeRecordingId: null,
      trimTarget: null,
      renderMode: 'raf',
      timerRunning: false,
      micMuted: false,
      micLevel: 0,
      systemLevel: 0,
    }),
}))
