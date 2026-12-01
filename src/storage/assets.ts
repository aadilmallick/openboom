import type { AssetKind } from '../types/studio'
import { deleteAsset, getAsset, listAssets, putAsset } from './localDb'

const imageCache = new Map<number, HTMLImageElement>()
const pending = new Map<number, Promise<HTMLImageElement | null>>()
const urlCache = new Map<number, string>()

export async function uploadAsset(kind: AssetKind, file: File): Promise<number> {
  return putAsset({
    kind,
    name: file.name,
    type: file.type || 'application/octet-stream',
    blob: file,
    createdAt: Date.now(),
  })
}

export function getCachedImage(id: number | null | undefined): HTMLImageElement | null {
  if (id == null) return null
  return imageCache.get(id) ?? null
}

export async function ensureImage(id: number | null | undefined): Promise<HTMLImageElement | null> {
  if (id == null) return null
  const cached = imageCache.get(id)
  if (cached) return cached
  const inFlight = pending.get(id)
  if (inFlight) return inFlight

  const task = (async () => {
    const record = await getAsset(id)
    if (!record) return null
    const url = URL.createObjectURL(record.blob)
    try {
      const image = new Image()
      image.decoding = 'async'
      image.src = url
      await image.decode()
      imageCache.set(id, image)
      const previous = urlCache.get(id)
      if (previous && previous !== url) URL.revokeObjectURL(previous)
      urlCache.set(id, url)
      return image
    } catch {
      URL.revokeObjectURL(url)
      return null
    } finally {
      pending.delete(id)
    }
  })()

  pending.set(id, task)
  return task
}

export async function deleteAssetCached(id: number): Promise<void> {
  imageCache.delete(id)
  const url = urlCache.get(id)
  if (url) URL.revokeObjectURL(url)
  urlCache.delete(id)
  await deleteAsset(id)
}

export async function assetUrl(id: number): Promise<string | null> {
  const record = await getAsset(id)
  if (!record) return null
  return URL.createObjectURL(record.blob)
}

export async function listStickerAssets() {
  return listAssets('sticker')
}

export function releaseAssetUrls(): void {
  for (const url of urlCache.values()) URL.revokeObjectURL(url)
  urlCache.clear()
}
