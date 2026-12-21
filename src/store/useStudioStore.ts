import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_LAYOUT, DEFAULT_THEME, DEFAULT_TIMER, DEFAULT_VIDEO } from '../lib/options'
import type { Cue, LayoutSettings, ThemeSettings, TimerSettings, VideoSettings } from '../types/studio'

type Snapshot = {
  theme: ThemeSettings
  video: VideoSettings
  layout: LayoutSettings
  timer: TimerSettings
  favorites: string[]
  customStickerIds: number[]
  cues: Cue[]
  cueIndex: number | null
}

type StudioState = Snapshot & {
  past: Snapshot[]
  future: Snapshot[]
  setTheme: (patch: Partial<ThemeSettings>) => void
  setVideo: (patch: Partial<VideoSettings>) => void
  setLayout: (patch: Partial<LayoutSettings>) => void
  setTimer: (patch: Partial<TimerSettings>) => void
  toggleFavorite: (id: string) => void
  addSticker: (id: number) => void
  removeSticker: (id: number) => void
  setCueIndex: (index: number | null) => void
  addCue: (cue: Cue) => void
  updateCue: (id: string, patch: Partial<Cue>) => void
  removeCue: (id: string) => void
  moveCue: (id: string, direction: -1 | 1) => void
  undo: () => void
  redo: () => void
  replaceSettings: (patch: Partial<Snapshot>) => void
  reset: () => void
}

const HISTORY_LIMIT = 60
const DEFAULT_FAVORITES = ['fire', 'clap', 'heart', 'party']

function snapshot(state: Snapshot): Snapshot {
  return {
    theme: state.theme,
    video: state.video,
    layout: state.layout,
    timer: state.timer,
    favorites: state.favorites,
    customStickerIds: state.customStickerIds,
    cues: state.cues,
    cueIndex: state.cueIndex,
  }
}

/** Pushes the pre-edit snapshot so ⌘Z can walk back through inspector changes. */
function withHistory(state: StudioState, patch: Partial<Snapshot>): Partial<StudioState> {
  return {
    ...patch,
    past: [...state.past.slice(-(HISTORY_LIMIT - 1)), snapshot(state)],
    future: [],
  }
}

function clampCueIndex(cueIndex: number | null, cues: Cue[]): number | null {
  if (cueIndex == null || cueIndex < 0 || cueIndex >= cues.length) return null
  return cueIndex
}

export const useStudioStore = create<StudioState>()(
  persist(
    (set) => ({
      theme: DEFAULT_THEME,
      video: DEFAULT_VIDEO,
      layout: DEFAULT_LAYOUT,
      timer: DEFAULT_TIMER,
      favorites: DEFAULT_FAVORITES,
      customStickerIds: [],
      cues: [],
      past: [],
      future: [],
      cueIndex: null,

      setTheme: (patch) => set((s) => withHistory(s, { theme: { ...s.theme, ...patch } })),
      setVideo: (patch) => set((s) => withHistory(s, { video: { ...s.video, ...patch } })),
      setLayout: (patch) => set((s) => withHistory(s, { layout: { ...s.layout, ...patch } })),
      setTimer: (patch) => set((s) => withHistory(s, { timer: { ...s.timer, ...patch } })),
      toggleFavorite: (id) =>
        set((s) =>
          withHistory(s, {
            favorites: s.favorites.includes(id) ? s.favorites.filter((f) => f !== id) : [...s.favorites, id],
          }),
        ),
      addSticker: (id) =>
        set((s) =>
          withHistory(s, {
            customStickerIds: s.customStickerIds.includes(id) ? s.customStickerIds : [...s.customStickerIds, id],
          }),
        ),
      removeSticker: (id) =>
        set((s) => withHistory(s, { customStickerIds: s.customStickerIds.filter((f) => f !== id) })),

      setCueIndex: (cueIndex) => set({ cueIndex }),
      addCue: (cue) => set((s) => withHistory(s, { cues: [...s.cues, cue] })),
      updateCue: (id, patch) =>
        set((s) => withHistory(s, { cues: s.cues.map((cue) => (cue.id === id ? { ...cue, ...patch } : cue)) })),
      removeCue: (id) =>
        set((s) => {
          const index = s.cues.findIndex((cue) => cue.id === id)
          const cues = s.cues.filter((cue) => cue.id !== id)
          const cueIndex =
            s.cueIndex == null || index === -1 || index > s.cueIndex
              ? s.cueIndex
              : Math.max(0, Math.min(cues.length - 1, s.cueIndex - (index <= s.cueIndex ? 1 : 0)))
          return withHistory(s, { cues, cueIndex: cues.length ? cueIndex : null })
        }),
      moveCue: (id, direction) =>
        set((s) => {
          const index = s.cues.findIndex((cue) => cue.id === id)
          const target = index + direction
          if (index === -1 || target < 0 || target >= s.cues.length) return {}
          const activeId = s.cueIndex != null ? (s.cues[s.cueIndex]?.id ?? null) : null
          const cues = [...s.cues]
          const [moved] = cues.splice(index, 1)
          cues.splice(target, 0, moved)
          const nextIndex = activeId != null ? cues.findIndex((cue) => cue.id === activeId) : -1
          return withHistory(s, { cues, cueIndex: nextIndex === -1 ? null : nextIndex })
        }),

      undo: () =>
        set((s) => {
          const previous = s.past[s.past.length - 1]
          if (!previous) return {}
          return {
            ...previous,
            cueIndex: clampCueIndex(previous.cueIndex, previous.cues),
            past: s.past.slice(0, -1),
            future: [snapshot(s), ...s.future].slice(0, HISTORY_LIMIT),
          }
        }),
      redo: () =>
        set((s) => {
          const next = s.future[0]
          if (!next) return {}
          return {
            ...next,
            cueIndex: clampCueIndex(next.cueIndex, next.cues),
            future: s.future.slice(1),
            past: [...s.past, snapshot(s)].slice(-HISTORY_LIMIT),
          }
        }),

      replaceSettings: (patch) => set((s) => withHistory(s, patch)),
      reset: () =>
        set((s) =>
          withHistory(s, {
            theme: DEFAULT_THEME,
            video: DEFAULT_VIDEO,
            layout: DEFAULT_LAYOUT,
            timer: DEFAULT_TIMER,
            favorites: DEFAULT_FAVORITES,
            customStickerIds: [],
            cues: [],
            cueIndex: null,
          }),
        ),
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
        cues: s.cues,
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
          cues: p.cues ?? [],
          past: [],
          future: [],
          cueIndex: null,
        }
      },
    },
  ),
)
