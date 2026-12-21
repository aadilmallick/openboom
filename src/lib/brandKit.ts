import { exportName } from './format'
import {
  BACKDROPS,
  BACKGROUND_MODES,
  COLOR_PRESETS,
  DEFAULT_LAYOUT,
  DEFAULT_THEME,
  DEFAULT_TIMER,
  DEFAULT_VIDEO,
  FONT_PAIRS,
  LAYOUTS,
  LOGO_CORNERS,
  PIP_CORNERS,
  PIP_SHAPES,
  PIP_SIZES,
  SPLIT_RATIOS,
  THEME_PRESETS,
  TIMER_MODES,
  TIMER_POSITIONS,
} from './options'
import { deleteAsset, getAsset, putAsset } from '../storage/localDb'
import { switchTimerMode, syncTimerDuration } from '../hooks/useTimer'
import { useRuntimeStore } from '../store/useRuntimeStore'
import { useStudioStore } from '../store/useStudioStore'
import type { AssetKind, LayoutSettings, ThemeSettings, TimerSettings, VideoSettings } from '../types/studio'

export type BrandKitAsset = {
  kind: AssetKind
  name: string
  type: string
  data: string
  target?: 'logo' | 'backdrop' | 'cameraBg'
}

export type BrandKit = {
  app: 'openboom'
  version: 1
  exportedAt: string
  settings: {
    theme?: Partial<ThemeSettings>
    video?: Partial<VideoSettings>
    layout?: Partial<LayoutSettings>
    timer?: Partial<TimerSettings>
  }
  assets?: BrandKitAsset[]
}

const ASSET_KINDS = new Set<AssetKind>(['logo', 'background', 'sticker'])
const THEME_PRESET_IDS = new Set<string>(THEME_PRESETS.map((p) => p.id))
const FONT_PAIR_IDS = new Set<string>(FONT_PAIRS.map((f) => f.id))
const BACKDROP_IDS = new Set<string>(BACKDROPS.map((b) => b.id))
const LOGO_CORNER_IDS = new Set<string>(LOGO_CORNERS.map((c) => c.id))
const COLOR_PRESET_IDS = new Set<string>(COLOR_PRESETS.map((p) => p.id))
const BACKGROUND_MODE_IDS = new Set<string>(BACKGROUND_MODES.map((m) => m.id))
const LAYOUT_IDS = new Set<string>(LAYOUTS.map((l) => l.id))
const PIP_CORNER_IDS = new Set<string>(PIP_CORNERS.map((c) => c.id))
const PIP_SHAPE_IDS = new Set<string>(PIP_SHAPES.map((s) => s.id))
const PIP_SIZE_IDS = new Set<string>(PIP_SIZES.map((s) => s.id))
const SPLIT_RATIO_IDS = new Set<number>(SPLIT_RATIOS.map((r) => r.id))
const TIMER_MODE_IDS = new Set<string>(TIMER_MODES.map((m) => m.id))
const TIMER_POSITION_IDS = new Set<string>(TIMER_POSITIONS.map((p) => p.id))

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function isStringOrUndefined(value: unknown): boolean {
  return value === undefined || typeof value === 'string'
}

function isBooleanOrUndefined(value: unknown): boolean {
  return value === undefined || typeof value === 'boolean'
}

function isFiniteNumberOrUndefined(value: unknown): boolean {
  return value === undefined || (typeof value === 'number' && Number.isFinite(value))
}

function isNullableNumberOrUndefined(value: unknown): boolean {
  return value === undefined || value === null || (typeof value === 'number' && Number.isFinite(value))
}

function isEnumOrUndefined<T extends string | number>(value: unknown, allowed: Set<T>): boolean {
  return value === undefined || allowed.has(value as T)
}

function validateTheme(value: unknown): boolean {
  if (value === undefined) return true
  if (!isPlainObject(value)) return false
  return (
    isEnumOrUndefined(value.preset, THEME_PRESET_IDS) &&
    isStringOrUndefined(value.name) &&
    isStringOrUndefined(value.title) &&
    isStringOrUndefined(value.location) &&
    isStringOrUndefined(value.statusMessage) &&
    isBooleanOrUndefined(value.showName) &&
    isBooleanOrUndefined(value.showTitle) &&
    isBooleanOrUndefined(value.showLocation) &&
    isBooleanOrUndefined(value.showClock) &&
    isBooleanOrUndefined(value.showLogo) &&
    isNullableNumberOrUndefined(value.logoAssetId) &&
    isEnumOrUndefined(value.logoCorner, LOGO_CORNER_IDS) &&
    isFiniteNumberOrUndefined(value.logoScale) &&
    isStringOrUndefined(value.accent) &&
    isEnumOrUndefined(value.fontPair, FONT_PAIR_IDS) &&
    isEnumOrUndefined(value.backdrop, BACKDROP_IDS) &&
    isNullableNumberOrUndefined(value.backdropAssetId) &&
    isBooleanOrUndefined(value.showLowerThird)
  )
}

function validateVideo(value: unknown): boolean {
  if (value === undefined) return true
  if (!isPlainObject(value)) return false
  return (
    isStringOrUndefined(value.deviceId) &&
    isStringOrUndefined(value.microphoneId) &&
    isBooleanOrUndefined(value.mirror) &&
    isFiniteNumberOrUndefined(value.zoom) &&
    isFiniteNumberOrUndefined(value.panX) &&
    isFiniteNumberOrUndefined(value.panY) &&
    isFiniteNumberOrUndefined(value.brightness) &&
    isFiniteNumberOrUndefined(value.contrast) &&
    isFiniteNumberOrUndefined(value.saturation) &&
    isFiniteNumberOrUndefined(value.warmth) &&
    isFiniteNumberOrUndefined(value.smoothing) &&
    isEnumOrUndefined(value.preset, COLOR_PRESET_IDS) &&
    isEnumOrUndefined(value.bgMode, BACKGROUND_MODE_IDS) &&
    isFiniteNumberOrUndefined(value.blur) &&
    isStringOrUndefined(value.bgId) &&
    isNullableNumberOrUndefined(value.bgAssetId) &&
    isStringOrUndefined(value.chromaColor) &&
    isFiniteNumberOrUndefined(value.similarity) &&
    isFiniteNumberOrUndefined(value.smoothness) &&
    isFiniteNumberOrUndefined(value.spill)
  )
}

function validateLayout(value: unknown): boolean {
  if (value === undefined) return true
  if (!isPlainObject(value)) return false
  return (
    isEnumOrUndefined(value.layout, LAYOUT_IDS) &&
    isEnumOrUndefined(value.pipCorner, PIP_CORNER_IDS) &&
    isEnumOrUndefined(value.pipShape, PIP_SHAPE_IDS) &&
    isEnumOrUndefined(value.pipSize, PIP_SIZE_IDS) &&
    isEnumOrUndefined(value.split, SPLIT_RATIO_IDS) &&
    isBooleanOrUndefined(value.screenPadding) &&
    isBooleanOrUndefined(value.magnify) &&
    isFiniteNumberOrUndefined(value.zoomLevel) &&
    isFiniteNumberOrUndefined(value.zoomX) &&
    isFiniteNumberOrUndefined(value.zoomY) &&
    isBooleanOrUndefined(value.camOff) &&
    isStringOrUndefined(value.camOffMessage)
  )
}

function validateTimer(value: unknown): boolean {
  if (value === undefined) return true
  if (!isPlainObject(value)) return false
  return (
    isEnumOrUndefined(value.mode, TIMER_MODE_IDS) &&
    isFiniteNumberOrUndefined(value.durationSec) &&
    isStringOrUndefined(value.topic) &&
    isEnumOrUndefined(value.position, TIMER_POSITION_IDS)
  )
}

const ASSET_TARGETS = new Set(['logo', 'backdrop', 'cameraBg'])

function validateAsset(value: unknown): value is BrandKitAsset {
  if (!isPlainObject(value)) return false
  return (
    typeof value.kind === 'string' &&
    ASSET_KINDS.has(value.kind as AssetKind) &&
    typeof value.name === 'string' &&
    typeof value.type === 'string' &&
    typeof value.data === 'string' &&
    (value.target === undefined || (typeof value.target === 'string' && ASSET_TARGETS.has(value.target)))
  )
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('Could not read asset'))
    reader.readAsDataURL(blob)
  })
}

function blobFromDataUrl(data: string): Blob {
  const comma = data.indexOf(',')
  if (!data.startsWith('data:') || comma === -1) {
    throw new Error('Brand kit asset is not a valid data URL')
  }
  const head = data.slice(0, comma)
  const body = data.slice(comma + 1)
  if (!head.includes(';base64')) {
    throw new Error('Brand kit asset must be base64-encoded')
  }
  const type = head.slice(head.indexOf(':') + 1, head.indexOf(';')) || 'application/octet-stream'
  const binary = atob(body)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type })
}

async function collect(
  kind: AssetKind,
  id: number | null,
  target: BrandKitAsset['target'],
): Promise<BrandKitAsset | null> {
  if (id == null) return null
  const record = await getAsset(id)
  if (!record) return null
  return { kind, name: record.name, type: record.type, data: await readAsDataUrl(record.blob), target }
}

export async function buildBrandKit(): Promise<BrandKit> {
  const { theme, video, layout, timer } = useStudioStore.getState()
  const { deviceId: _deviceId, microphoneId: _microphoneId, ...exportedVideo } = video
  const assets = (
    await Promise.all([
      collect('logo', theme.logoAssetId, 'logo'),
      collect('background', theme.backdropAssetId, 'backdrop'),
      collect('background', video.bgAssetId, 'cameraBg'),
    ])
  ).filter((asset): asset is BrandKitAsset => asset !== null)

  return {
    app: 'openboom',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: { theme, video: exportedVideo, layout, timer },
    assets,
  }
}

export async function downloadBrandKit(): Promise<void> {
  const kit = await buildBrandKit()
  const { saveBlob } = await import('../engine/Trimmer')
  const blob = new Blob([JSON.stringify(kit, null, 2)], { type: 'application/json' })
  await saveBlob(blob, exportName('openboom-brand-kit', 'json'))
}

function isBrandKit(value: unknown): value is BrandKit {
  if (!isPlainObject(value)) return false
  if (value.app !== 'openboom') return false
  if (value.version !== undefined && value.version !== 1) return false
  if (!isPlainObject(value.settings)) return false
  const settings = value.settings
  if (
    !validateTheme(settings.theme) ||
    !validateVideo(settings.video) ||
    !validateLayout(settings.layout) ||
    !validateTimer(settings.timer)
  ) {
    return false
  }
  if (value.assets !== undefined) {
    if (!Array.isArray(value.assets) || !value.assets.every(validateAsset)) return false
  }
  return true
}

/** Re-inserts bundled art under fresh ids and applies the shared look. */
export async function importBrandKit(file: File): Promise<void> {
  const runtime = useRuntimeStore.getState()
  const parsed: unknown = JSON.parse(await file.text())
  if (!isBrandKit(parsed)) throw new Error('That file is not an OpenBoom brand kit')

  const decodedAssets = (parsed.assets ?? []).map((asset) => ({
    kind: asset.kind,
    name: asset.name,
    type: asset.type,
    target: asset.target,
    blob: blobFromDataUrl(asset.data),
  }))

  const ids: { logo?: number; backdrop?: number; cameraBg?: number } = {}
  const insertedIds: number[] = []
  try {
    for (const asset of decodedAssets) {
      const id = await putAsset({
        kind: asset.kind,
        name: asset.name,
        type: asset.type,
        blob: asset.blob,
        createdAt: Date.now(),
      })
      insertedIds.push(id)
      const slot =
        asset.target ?? (asset.kind === 'logo' ? 'logo' : asset.kind === 'background' ? 'backdrop' : undefined)
      if (slot) ids[slot] = id
    }
  } catch (error) {
    await Promise.all(insertedIds.map((id) => deleteAsset(id).catch(() => undefined)))
    throw error
  }

  const currentStudio = useStudioStore.getState()
  const theme: ThemeSettings = {
    ...DEFAULT_THEME,
    ...parsed.settings.theme,
    logoAssetId: ids.logo ?? null,
    backdropAssetId: ids.backdrop ?? null,
  }
  const video: VideoSettings = {
    ...DEFAULT_VIDEO,
    ...parsed.settings.video,
    bgAssetId: ids.cameraBg ?? null,
    deviceId: currentStudio.video.deviceId,
    microphoneId: currentStudio.video.microphoneId,
  }
  const layout: LayoutSettings = {
    ...DEFAULT_LAYOUT,
    ...parsed.settings.layout,
    camOff: currentStudio.layout.camOff,
  }
  const timer: TimerSettings = {
    ...DEFAULT_TIMER,
    ...parsed.settings.timer,
  }

  const previousTimerMode = currentStudio.timer.mode
  currentStudio.replaceSettings({ theme, video, layout, timer })
  if (timer.mode !== previousTimerMode) {
    switchTimerMode(timer.mode, timer.durationSec)
  } else if (timer.mode === 'countdown') {
    syncTimerDuration(timer.durationSec)
  }
  runtime.toast('Brand kit applied', 'success')
}
