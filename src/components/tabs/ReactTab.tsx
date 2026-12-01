import { useEffect, useRef, useState } from 'react'
import { Sparkles, Star, Trash2, Upload, Wand2, Zap } from 'lucide-react'
import { engine } from '../../engine/StudioEngine'
import { REACTIONS } from '../../lib/reactions'
import { deleteAssetCached, listStickerAssets, uploadAsset } from '../../storage/assets'
import { cn } from '../../lib/format'
import { useRuntimeStore } from '../../store/useRuntimeStore'
import { useStudioStore } from '../../store/useStudioStore'
import { EmptyState, Section } from '../ui'

type StickerItem = { id: number; name: string; url: string }

export function ReactTab() {
  const favorites = useStudioStore((state) => state.favorites)
  const toggleFavorite = useStudioStore((state) => state.toggleFavorite)
  const toast = useRuntimeStore((state) => state.toast)
  const [stickers, setStickers] = useState<StickerItem[]>([])
  const urlsRef = useRef<string[]>([])
  const fileRef = useRef<HTMLInputElement>(null)

  const loadStickers = async () => {
    const records = await listStickerAssets()
    for (const url of urlsRef.current) URL.revokeObjectURL(url)
    const items = records
      .filter((record) => record.id != null)
      .map((record) => ({ id: record.id as number, name: record.name, url: URL.createObjectURL(record.blob) }))
    urlsRef.current = items.map((item) => item.url)
    setStickers(items)
  }

  useEffect(() => {
    void loadStickers()
    return () => {
      for (const url of urlsRef.current) URL.revokeObjectURL(url)
    }
  }, [])

  const handleUpload = async (file: File | undefined) => {
    if (!file) return
    const id = await uploadAsset('sticker', file)
    await loadStickers()
    await engine.triggerSticker(id)
    toast('Sticker saved and triggered', 'success')
  }

  const removeSticker = async (id: number) => {
    await deleteAssetCached(id)
    await loadStickers()
  }

  return (
    <div className="space-y-7">
      <Section
        title="Emoji bursts"
        icon={<Sparkles className="size-3.5" />}
        action={<span className="text-[10px] text-ink-500">Click to fire</span>}
      >
        <div className="grid grid-cols-4 gap-1.5">
          {REACTIONS.filter((reaction) => reaction.kind === 'emoji').map((reaction) => {
            const favorite = favorites.includes(reaction.id)
            return (
              <div key={reaction.id} className="group relative">
                <button
                  type="button"
                  onClick={() => engine.triggerReaction(reaction.id)}
                  aria-label={`React with ${reaction.label}`}
                  data-testid={`reaction-${reaction.id}`}
                  className="flex w-full flex-col items-center gap-1 rounded-xl border border-white/[0.07] bg-white/[0.03] py-2.5 transition hover:border-white/20 hover:bg-white/[0.07] active:scale-95"
                >
                  <span className="text-xl leading-none">{reaction.emoji}</span>
                  <span className="text-[9px] text-ink-500">{reaction.label}</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleFavorite(reaction.id)}
                  aria-label={`${favorite ? 'Remove' : 'Add'} ${reaction.label} ${favorite ? 'from' : 'to'} favorites`}
                  aria-pressed={favorite}
                  className={cn(
                    'absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full border transition',
                    favorite
                      ? 'border-amber-300/60 bg-amber-400/20 text-amber-300'
                      : 'border-white/10 bg-ink-900 text-ink-500 opacity-0 group-hover:opacity-100',
                  )}
                >
                  <Star className={cn('size-2.5', favorite && 'fill-amber-300')} />
                </button>
              </div>
            )
          })}
        </div>
        <p className="text-[10.5px] leading-relaxed text-ink-500">
          Starred reactions appear in the floating remote for one-tap access mid-call.
        </p>
      </Section>

      <Section title="Effects" icon={<Zap className="size-3.5" />}>
        <div className="grid grid-cols-3 gap-2">
          {REACTIONS.filter((reaction) => reaction.kind === 'effect').map((reaction) => (
            <button
              key={reaction.id}
              type="button"
              onClick={() => engine.triggerReaction(reaction.id)}
              aria-label={`Trigger ${reaction.label}`}
              data-testid={`effect-${reaction.id}`}
              className="flex flex-col items-center gap-1 rounded-xl border border-white/[0.07] bg-white/[0.03] py-3 text-[10px] text-ink-300 transition hover:border-white/20 hover:bg-white/[0.07]"
            >
              <span className="text-lg leading-none">{reaction.emoji}</span>
              {reaction.label}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Custom stickers" icon={<Wand2 className="size-3.5" />}>
        <input
          ref={fileRef}
          type="file"
          accept="image/gif,image/png,image/webp,image/jpeg"
          className="hidden"
          data-testid="sticker-file"
          onChange={(event) => void handleUpload(event.target.files?.[0])}
        />
        <button type="button" className="btn btn-sm w-full" onClick={() => fileRef.current?.click()}>
          <Upload className="size-3.5" />
          Upload GIF or sticker
        </button>
        {stickers.length === 0 ? (
          <EmptyState
            icon={<Wand2 className="size-4" />}
            title="No stickers yet"
            body="Drop in a GIF and it plays as a timed overlay in the top-right of the stage."
          />
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {stickers.map((sticker) => (
              <div key={sticker.id} className="group relative overflow-hidden rounded-xl border border-white/10 bg-ink-900">
                <button
                  type="button"
                  onClick={() => void engine.triggerSticker(sticker.id)}
                  className="block h-16 w-full"
                  aria-label={`Trigger sticker ${sticker.name}`}
                  data-testid={`sticker-${sticker.id}`}
                >
                  <img src={sticker.url} alt={sticker.name} className="h-full w-full object-cover" />
                </button>
                <button
                  type="button"
                  onClick={() => void removeSticker(sticker.id)}
                  aria-label={`Delete sticker ${sticker.name}`}
                  className="absolute right-1 top-1 hidden size-5 items-center justify-center rounded-md bg-black/70 text-ink-300 group-hover:flex hover:text-live-400"
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Section>
    </div>
  )
}
