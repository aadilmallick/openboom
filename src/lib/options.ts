import type {
  BackdropId,
  BackgroundMode,
  ColorPresetId,
  FontPairId,
  LayoutId,
  LayoutSettings,
  LogoCorner,
  PipCorner,
  PipShape,
  PipSize,
  SplitRatio,
  ThemePresetId,
  ThemeSettings,
  TimerMode,
  TimerPosition,
  TimerSettings,
  VideoSettings,
} from '../types/studio'

export type { TabId } from '../types/studio'

export type LayoutMeta = {
  id: LayoutId
  label: string
  hint: string
  needsScreen: boolean
  shortcut: string
}

export const LAYOUTS: LayoutMeta[] = [
  { id: 'camera-only', label: 'Camera', hint: 'Full-frame enhanced camera', needsScreen: false, shortcut: '1' },
  { id: 'pip', label: 'PiP', hint: 'Screen with a floating camera bubble', needsScreen: true, shortcut: '2' },
  { id: 'side-by-side', label: 'Split', hint: 'Screen and camera side by side', needsScreen: true, shortcut: '3' },
  { id: 'presenter-overlay', label: 'Overlay', hint: 'Cut-out presenter over the screen', needsScreen: true, shortcut: '4' },
  { id: 'screen-only', label: 'Screen', hint: 'Fullscreen shared screen', needsScreen: true, shortcut: '5' },
  { id: 'mobile-frame', label: 'Mobile', hint: 'Portrait capture inside a phone bezel', needsScreen: true, shortcut: '6' },
]

export const THEME_PRESETS: { id: ThemePresetId; label: string; description: string }[] = [
  { id: 'glass', label: 'Minimal Glass', description: 'Frosted pill with a hairline border' },
  { id: 'broadcast', label: 'Broadcast Bold', description: 'Heavy accent bar, network energy' },
  { id: 'pill', label: 'Studio Pill', description: 'Compact rounded capsule' },
  { id: 'editorial', label: 'Editorial Bar', description: 'Serif name, thin rule, no chrome' },
]

export const FONT_PAIRS: { id: FontPairId; label: string; display: string; body: string }[] = [
  {
    id: 'inter',
    label: 'Modern',
    display: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    body: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  {
    id: 'grotesk',
    label: 'Grotesk',
    display: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    body: '"Helvetica Neue", Helvetica, Arial, sans-serif',
  },
  {
    id: 'serif',
    label: 'Editorial',
    display: '"Iowan Old Style", "Palatino", Georgia, serif',
    body: '"Inter", -apple-system, sans-serif',
  },
  {
    id: 'mono',
    label: 'Technical',
    display: '"SF Mono", ui-monospace, Menlo, monospace',
    body: '"SF Mono", ui-monospace, Menlo, monospace',
  },
]

export const BACKDROPS: { id: BackdropId; label: string; colors: string[] }[] = [
  { id: 'obsidian', label: 'Obsidian', colors: ['#14161d', '#0a0b0f'] },
  { id: 'aurora', label: 'Aurora', colors: ['#1b2450', '#0b1020', '#2a1450'] },
  { id: 'sunset', label: 'Sunset', colors: ['#3b1330', '#1a0d1c', '#5a2418'] },
  { id: 'tide', label: 'Tide', colors: ['#062b2f', '#071a20', '#0b2e42'] },
  { id: 'citrus', label: 'Citrus', colors: ['#2a2410', '#12140c', '#3b2a0c'] },
  { id: 'paper', label: 'Paper', colors: ['#e7e3da', '#d6d1c6', '#c9c3b6'] },
]

export const VIRTUAL_BACKGROUNDS: { id: string; label: string; colors: string[] }[] = [
  { id: 'studio-aurora', label: 'Aurora Studio', colors: ['#101b3d', '#3b1d6e', '#0a1024'] },
  { id: 'studio-sunrise', label: 'Sunrise', colors: ['#3a1c2c', '#7a3b25', '#1b0f18'] },
  { id: 'studio-fog', label: 'Fog', colors: ['#d8dde4', '#a9b3c0', '#eef1f4'] },
  { id: 'studio-forest', label: 'Forest', colors: ['#0d2a22', '#1d4a37', '#07120f'] },
  { id: 'studio-clay', label: 'Clay', colors: ['#2a1717', '#6b3f31', '#150c0c'] },
  { id: 'studio-mono', label: 'Graphite', colors: ['#1b1c20', '#33353d', '#0c0d10'] },
]

export const COLOR_PRESETS: {
  id: ColorPresetId
  label: string
  brightness: number
  contrast: number
  saturation: number
  warmth: number
}[] = [
  { id: 'natural', label: 'Natural', brightness: 100, contrast: 100, saturation: 100, warmth: 0 },
  { id: 'warm', label: 'Studio Warm', brightness: 104, contrast: 104, saturation: 108, warmth: 16 },
  { id: 'cool', label: 'Crisp Cool', brightness: 102, contrast: 108, saturation: 96, warmth: -14 },
  { id: 'cinematic', label: 'Cinematic', brightness: 97, contrast: 118, saturation: 92, warmth: 6 },
  { id: 'mono', label: 'Monochrome', brightness: 102, contrast: 112, saturation: 0, warmth: 0 },
]

export const PIP_CORNERS: { id: PipCorner; label: string }[] = [
  { id: 'tl', label: 'Top left' },
  { id: 'tr', label: 'Top right' },
  { id: 'bl', label: 'Bottom left' },
  { id: 'br', label: 'Bottom right' },
]

export const PIP_SIZES: { id: PipSize; label: string; px: number }[] = [
  { id: 'sm', label: 'S', px: 420 },
  { id: 'md', label: 'M', px: 520 },
  { id: 'lg', label: 'L', px: 640 },
]

export const PIP_SHAPES: { id: PipShape; label: string }[] = [
  { id: 'rect', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
]

export const SPLIT_RATIOS: { id: SplitRatio; label: string }[] = [
  { id: 50, label: '50 / 50' },
  { id: 70, label: '70 / 30' },
]

export const LOGO_CORNERS: { id: LogoCorner; label: string }[] = [
  { id: 'tl', label: 'Top left' },
  { id: 'tr', label: 'Top right' },
  { id: 'bl', label: 'Bottom left' },
  { id: 'br', label: 'Bottom right' },
]

export const BACKGROUND_MODES: { id: BackgroundMode; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'blur', label: 'Blur' },
  { id: 'virtual', label: 'Virtual' },
  { id: 'chroma', label: 'Chroma' },
]

export const TIMER_MODES: { id: TimerMode; label: string }[] = [
  { id: 'countdown', label: 'Countdown' },
  { id: 'stopwatch', label: 'Stopwatch' },
]

export const TIMER_POSITIONS: { id: TimerPosition; label: string }[] = [
  { id: 'pill', label: 'Corner pill' },
  { id: 'fullscreen', label: 'Fullscreen' },
]

export const TIMER_PRESETS = [60, 180, 300, 600, 900]

export const ACCENTS = ['#818CF8', '#38BDF8', '#34D399', '#FBBF24', '#FB7185', '#F472B6', '#F5F5F4']

export const DEFAULT_THEME: ThemeSettings = {
  preset: 'glass',
  name: 'Alex Rivera',
  title: 'Product Designer · @alexbuilds',
  location: 'Toronto, Canada',
  statusMessage: 'Be Right Back',
  showName: true,
  showTitle: true,
  showLocation: true,
  showClock: true,
  showLogo: false,
  logoAssetId: null,
  logoCorner: 'tr',
  logoScale: 100,
  accent: '#818CF8',
  fontPair: 'inter',
  backdrop: 'aurora',
  backdropAssetId: null,
  showLowerThird: true,
}

export const DEFAULT_VIDEO: VideoSettings = {
  deviceId: 'default',
  microphoneId: 'default',
  mirror: true,
  zoom: 1,
  panX: 0,
  panY: 0,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
  smoothing: 30,
  preset: 'natural',
  bgMode: 'none',
  blur: 45,
  bgId: 'studio-aurora',
  bgAssetId: null,
  chromaColor: '#1fbf6b',
  similarity: 35,
  smoothness: 22,
  spill: 40,
}

export const DEFAULT_LAYOUT: LayoutSettings = {
  layout: 'camera-only',
  pipCorner: 'br',
  pipShape: 'rect',
  pipSize: 'md',
  split: 70,
  screenPadding: true,
  magnify: false,
  zoomLevel: 2.2,
  zoomX: 0.5,
  zoomY: 0.5,
  camOff: false,
  camOffMessage: 'Be Right Back',
}

export const DEFAULT_TIMER: TimerSettings = {
  mode: 'countdown',
  durationSec: 300,
  topic: 'Product Demo',
  position: 'pill',
}
