import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_LAYOUT, DEFAULT_THEME, DEFAULT_TIMER, DEFAULT_VIDEO } from '../lib/options'
import type { LayoutSettings, ThemeSettings, TimerSettings, VideoSettings } from '../types/studio'

type StudioState = {
  theme: ThemeSettings
  video: VideoSettings
  layout: LayoutSettings
  timer: TimerSettings
  favorites: string[]
  customStickerIds: number[]
  setTheme: (patch: Partial<ThemeSettings>) => void
  setVideo: (patch: Partial<VideoSettings>) => void
  setLayout: (patch: Partial<LayoutSettings>) => void
  setTimer: (patch: Partial<TimerSettings>) => void
  toggleFavorite: (id: string) => void
  addSticker: (id: number) => void
  removeSticker: (id: number) => void
  reset: () => void
}

export const useStudioStore = create<StudioState>()(
  persist(
    (set) => ({
      theme: DEFAULT_THEME,
      video: DEFAULT_VIDEO,
      layout: DEFAULT_LAYOUT,
      timer: DEFAULT_TIMER,
      favorites: ['fire', 'clap', 'heart', 'party'],
      customStickerIds: [],
      setTheme: (patch) => set((s) => ({ theme: { ...s.theme, ...patch } })),
      setVideo: (patch) => set((s) => ({ video: { ...s.video, ...patch } })),
      setLayout: (patch) => set((s) => ({ layout: { ...s.layout, ...patch } })),
      setTimer: (patch) => set((s) => ({ timer: { ...s.timer, ...patch } })),
      toggleFavorite: (id) =>
        set((s) => ({
          favorites: s.favorites.includes(id)
            ? s.favorites.filter((f) => f !== id)
            : [...s.favorites, id],
        })),
      addSticker: (id) =>
        set((s) => ({ customStickerIds: s.customStickerIds.includes(id) ? s.customStickerIds : [...s.customStickerIds, id] })),
      removeSticker: (id) =>
        set((s) => ({ customStickerIds: s.customStickerIds.filter((f) => f !== id) })),
      reset: () =>
        set({
          theme: DEFAULT_THEME,
          video: DEFAULT_VIDEO,
          layout: DEFAULT_LAYOUT,
          timer: DEFAULT_TIMER,
          favorites: ['fire', 'clap', 'heart', 'party'],
        }),
    }),
    {
      name: 'openboom.settings.v1',
      version: 1,
      partialize: (s) => ({
        theme: s.theme,
        video: s.video,
        layout: s.layout,
        timer: s.timer,
        favorites: s.favorites,
        customStickerIds: s.customStickerIds,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<StudioState>
        return {
          ...current,
          ...p,
          theme: { ...DEFAULT_THEME, ...(p.theme ?? {}) },
          video: { ...DEFAULT_VIDEO, ...(p.video ?? {}) },
          layout: { ...DEFAULT_LAYOUT, ...(p.layout ?? {}) },
          timer: { ...DEFAULT_TIMER, ...(p.timer ?? {}) },
        }
      },
    },
  ),
)
