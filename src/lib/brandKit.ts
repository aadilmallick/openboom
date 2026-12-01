import { exportName } from './format'
import { DEFAULT_LAYOUT, DEFAULT_THEME, DEFAULT_TIMER, DEFAULT_VIDEO } from './options'
import { getAsset, putAsset } from '../storage/localDb'
import { useRuntimeStore } from '../store/useRuntimeStore'
import { useStudioStore } from '../store/useStudioStore'
import type { AssetKind, LayoutSettings, ThemeSettings, TimerSettings, VideoSettings } from '../types/studio'

export type BrandKitAsset = { kind: AssetKind; name: string; type: string; data: string }

export type BrandKit = {
  app: 'openboom'
  version: 1
  exportedAt: string
  settings: {
    theme: ThemeSettings
    video: VideoSettings
    layout: LayoutSettings
    timer: TimerSettings
  }
  assets: BrandKitAsset[]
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
  const [head, body = ''] = data.split(',')
  const type = head.slice(head.indexOf(':') + 1, head.indexOf(';')) || 'application/octet-stream'
  const binary = atob(body)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type })
}

async function collect(kind: AssetKind, id: number | null): Promise<BrandKitAsset | null> {
  if (id == null) return null
  const record = await getAsset(id)
  if (!record) return null
  return { kind, name: record.name, type: record.type, data: await readAsDataUrl(record.blob) }
}

export async function buildBrandKit(): Promise<BrandKit> {
  const { theme, video, layout, timer } = useStudioStore.getState()
  const assets = (
    await Promise.all([collect('logo', theme.logoAssetId), collect('background', theme.backdropAssetId)])
  ).filter((asset): asset is BrandKitAsset => asset !== null)

  return {
    app: 'openboom',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: { theme, video, layout, timer },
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
  if (!value || typeof value !== 'object') return false
  const kit = value as Partial<BrandKit>
  return kit.app === 'openboom' && !!kit.settings && typeof kit.settings === 'object'
}

/** Re-inserts bundled art under fresh ids and applies the shared look. */
export async function importBrandKit(file: File): Promise<void> {
  const runtime = useRuntimeStore.getState()
  const parsed: unknown = JSON.parse(await file.text())
  if (!isBrandKit(parsed)) throw new Error('That file is not an OpenBoom brand kit')

  const ids: Partial<Record<AssetKind, number>> = {}
  for (const asset of parsed.assets ?? []) {
    ids[asset.kind] = await putAsset({
      kind: asset.kind,
      name: asset.name,
      type: asset.type,
      blob: blobFromDataUrl(asset.data),
      createdAt: Date.now(),
    })
  }

  const theme: ThemeSettings = {
    ...DEFAULT_THEME,
    ...parsed.settings.theme,
    logoAssetId: ids.logo ?? null,
    backdropAssetId: ids.background ?? null,
  }
  const video: VideoSettings = {
    ...DEFAULT_VIDEO,
    ...parsed.settings.video,
    bgAssetId: null,
    deviceId: useStudioStore.getState().video.deviceId,
    microphoneId: useStudioStore.getState().video.microphoneId,
  }

  useStudioStore.getState().replaceSettings({
    theme,
    video,
    layout: { ...DEFAULT_LAYOUT, ...parsed.settings.layout },
    timer: { ...DEFAULT_TIMER, ...parsed.settings.timer },
  })
  runtime.toast('Brand kit applied', 'success')
}
