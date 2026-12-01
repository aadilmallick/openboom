export type LayoutId =
  | 'camera-only'
  | 'pip'
  | 'side-by-side'
  | 'presenter-overlay'
  | 'screen-only'
  | 'mobile-frame'

export type PipCorner = 'tl' | 'tr' | 'bl' | 'br'
export type PipShape = 'rect' | 'circle'
export type PipSize = 'sm' | 'md' | 'lg'
export type SplitRatio = 50 | 70
export type LogoCorner = 'tl' | 'tr' | 'bl' | 'br'

export type BackgroundMode = 'none' | 'blur' | 'virtual' | 'chroma'
export type ColorPresetId = 'natural' | 'warm' | 'cool' | 'cinematic' | 'mono'
export type BackdropId = 'obsidian' | 'aurora' | 'sunset' | 'tide' | 'citrus' | 'paper'
export type ThemePresetId = 'glass' | 'broadcast' | 'pill' | 'editorial'
export type FontPairId = 'inter' | 'grotesk' | 'serif' | 'mono'
export type TimerMode = 'countdown' | 'stopwatch'
export type TimerPosition = 'pill' | 'fullscreen'
export type TabId = 'video' | 'themes' | 'present' | 'react' | 'timer' | 'cues'

export type ThemeSettings = {
  preset: ThemePresetId
  name: string
  title: string
  location: string
  statusMessage: string
  showName: boolean
  showTitle: boolean
  showLocation: boolean
  showClock: boolean
  showLogo: boolean
  logoAssetId: number | null
  logoCorner: LogoCorner
  logoScale: number
  accent: string
  fontPair: FontPairId
  backdrop: BackdropId
  backdropAssetId: number | null
  showLowerThird: boolean
}

export type VideoSettings = {
  deviceId: string
  microphoneId: string
  mirror: boolean
  zoom: number
  panX: number
  panY: number
  brightness: number
  contrast: number
  saturation: number
  warmth: number
  smoothing: number
  preset: ColorPresetId
  bgMode: BackgroundMode
  blur: number
  bgId: string
  bgAssetId: number | null
  chromaColor: string
  similarity: number
  smoothness: number
  spill: number
}

export type LayoutSettings = {
  layout: LayoutId
  pipCorner: PipCorner
  pipShape: PipShape
  pipSize: PipSize
  split: SplitRatio
  screenPadding: boolean
  magnify: boolean
  zoomLevel: number
  zoomX: number
  zoomY: number
  camOff: boolean
  camOffMessage: string
}

export type TimerSettings = {
  mode: TimerMode
  durationSec: number
  topic: string
  position: TimerPosition
}

export type Geometry = { x: number; y: number; w: number; h: number; radius: number; alpha: number }

export type AssetKind = 'logo' | 'background' | 'sticker'

/** Anything drawable by Canvas2D with known intrinsic dimensions (DOM image, bitmap or frame). */
export type RenderImage = { source: CanvasImageSource; width: number; height: number }

export type CueTimerAction = 'none' | 'start' | 'pause' | 'reset'

/** One beat of a run of show: a layout, a framing, and an optional timer action. */
export type Cue = {
  id: string
  label: string
  notes: string
  layout: LayoutId
  magnify: boolean
  zoomLevel: number
  zoomX: number
  zoomY: number
  camOff: boolean
  timer: CueTimerAction
  timerSeconds: number
}
