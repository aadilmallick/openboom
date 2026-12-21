import { useRef } from 'react'
import { Image, Package, Palette, Type, Upload } from 'lucide-react'
import { FONT_PAIRS, LOGO_CORNERS, THEME_PRESETS } from '../../lib/options'
import { downloadBrandKit, importBrandKit } from '../../lib/brandKit'
import { ACCENTS } from '../../lib/options'
import { useAssetUrl } from '../../hooks/useAssetUrl'
import { uploadAsset } from '../../storage/assets'
import { useRuntimeStore } from '../../store/useRuntimeStore'
import { useStudioStore } from '../../store/useStudioStore'
import { BACKDROPS } from '../../lib/options'
import { Section, Segmented, SegmentedSwatches, Slider, TextField, Toggle } from '../ui'

export function ThemesTab() {
  const theme = useStudioStore((state) => state.theme)
  const setTheme = useStudioStore((state) => state.setTheme)
  const layout = useStudioStore((state) => state.layout)
  const setLayout = useStudioStore((state) => state.setLayout)
  const toast = useRuntimeStore((state) => state.toast)
  const logoFileRef = useRef<HTMLInputElement>(null)
  const wallFileRef = useRef<HTMLInputElement>(null)
  const kitFileRef = useRef<HTMLInputElement>(null)
  const logoUrl = useAssetUrl(theme.logoAssetId)
  const wallpaperUrl = useAssetUrl(theme.backdropAssetId)

  const handleUpload = async (kind: 'logo' | 'background', file: File | undefined) => {
    if (!file) return
    const id = await uploadAsset(kind, file)
    if (kind === 'logo') {
      setTheme({ logoAssetId: id, showLogo: true })
      toast('Logo added to your theme', 'success')
    } else {
      setTheme({ backdropAssetId: id })
      toast('Wallpaper added to your backdrop', 'success')
    }
  }

  return (
    <div className="space-y-7">
      <Section title="Brand kit" icon={<Package className="size-3.5" />}>
        <p className="text-[10.5px] leading-relaxed text-ink-500">
          One JSON file carrying your theme, layout, timer and artwork — hand it to a teammate to match the show exactly.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() =>
              void downloadBrandKit().catch((error: unknown) =>
                toast(error instanceof Error ? error.message : 'That brand kit could not be exported', 'error'),
              )
            }
            data-testid="brand-export"
          >
            <Package className="size-3.5" />
            Export kit
          </button>
          <button type="button" className="btn btn-sm" onClick={() => kitFileRef.current?.click()} data-testid="brand-import-button">
            <Upload className="size-3.5" />
            Import kit
          </button>
        </div>
        <input
          ref={kitFileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          data-testid="brand-import"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (!file) return
            void importBrandKit(file).catch((error: unknown) =>
              toast(error instanceof Error ? error.message : 'That brand kit could not be read', 'error'),
            )
          }}
        />
      </Section>

      <Section title="Style" icon={<Palette className="size-3.5" />}>
        <div className="grid grid-cols-2 gap-2">
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setTheme({ preset: preset.id })}
              aria-pressed={theme.preset === preset.id}
              data-testid={`theme-preset-${preset.id}`}
              className={
                theme.preset === preset.id
                  ? 'rounded-xl border border-brand-400/70 bg-brand-500/10 p-2.5 text-left ring-2 ring-brand-500/20'
                  : 'rounded-xl border border-white/10 bg-white/[0.02] p-2.5 text-left transition hover:border-white/25'
              }
            >
              <ThemePreview kind={preset.id} accent={theme.accent} />
              <p className="mt-2 text-[11px] font-semibold text-ink-100">{preset.label}</p>
              <p className="mt-0.5 text-[10px] leading-snug text-ink-500">{preset.description}</p>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Identity" icon={<Type className="size-3.5" />}>
        <TextField label="Name" value={theme.name} onChange={(name) => setTheme({ name })} testId="theme-name" maxLength={42} />
        <TextField
          label="Title / handle"
          value={theme.title}
          onChange={(title) => setTheme({ title })}
          testId="theme-title"
          maxLength={64}
        />
        <TextField
          label="Location"
          value={theme.location}
          onChange={(location) => setTheme({ location })}
          testId="theme-location"
          maxLength={48}
        />
        <TextField
          label="Cam-off message"
          value={layout.camOffMessage}
          onChange={(camOffMessage) => setLayout({ camOffMessage })}
          testId="camoff-message"
          maxLength={32}
        />
        <div className="space-y-2 pt-1">
          <Toggle label="Lower third" checked={theme.showLowerThird} onChange={(showLowerThird) => setTheme({ showLowerThird })} testId="toggle-lower-third" />
          <Toggle label="Show name" checked={theme.showName} onChange={(showName) => setTheme({ showName })} />
          <Toggle label="Show title" checked={theme.showTitle} onChange={(showTitle) => setTheme({ showTitle })} />
          <Toggle label="Show location" checked={theme.showLocation} onChange={(showLocation) => setTheme({ showLocation })} />
          <Toggle label="Live clock" checked={theme.showClock} onChange={(showClock) => setTheme({ showClock })} testId="toggle-clock" />
        </div>
      </Section>

      <Section title="Accent & type" icon={<Palette className="size-3.5" />}>
        <div className="flex flex-wrap items-center gap-1.5">
          {ACCENTS.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Accent ${color}`}
              aria-pressed={theme.accent.toLowerCase() === color.toLowerCase()}
              onClick={() => setTheme({ accent: color })}
              data-testid={`accent-${color.replace('#', '')}`}
              className="size-7 rounded-full border-2 transition hover:scale-105"
              style={{
                backgroundColor: color,
                borderColor: theme.accent.toLowerCase() === color.toLowerCase() ? '#ffffff' : 'rgba(255,255,255,0.18)',
              }}
            />
          ))}
          <input
            type="color"
            value={theme.accent}
            aria-label="Custom accent colour"
            onChange={(event) => setTheme({ accent: event.target.value })}
            className="ml-1 h-7 w-9 rounded-lg"
          />
        </div>
        <div>
          <span className="label mb-1.5 block">Font pair</span>
          <Segmented
            label="Font pair"
            options={FONT_PAIRS.map((font) => ({ id: font.id, label: font.label }))}
            value={theme.fontPair}
            onChange={(fontPair) => setTheme({ fontPair })}
          />
        </div>
      </Section>

      <Section title="Logo" icon={<Image className="size-3.5" />}>
        <Toggle
          label="Show logo"
          hint="PNG or SVG with transparency works best"
          checked={theme.showLogo}
          onChange={(showLogo) => setTheme({ showLogo })}
          testId="toggle-logo"
        />
        <input
          ref={logoFileRef}
          type="file"
          accept="image/png,image/svg+xml,image/webp,image/jpeg"
          className="hidden"
          data-testid="logo-file"
          onChange={(event) => void handleUpload('logo', event.target.files?.[0])}
        />
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-sm flex-1" onClick={() => logoFileRef.current?.click()}>
            <Upload className="size-3.5" />
            Upload logo
          </button>
          {logoUrl ? (
            <img src={logoUrl} alt="Current logo" className="size-9 rounded-lg border border-white/10 bg-white/5 object-contain p-1" />
          ) : null}
        </div>
        <div>
          <span className="label mb-1.5 block">Corner</span>
          <Segmented
            label="Logo corner"
            options={LOGO_CORNERS.map((corner) => ({ id: corner.id, label: corner.label.replace('Top ', 'T').replace('Bottom ', 'B') }))}
            value={theme.logoCorner}
            onChange={(logoCorner) => setTheme({ logoCorner })}
          />
        </div>
        <Slider label="Logo size" value={theme.logoScale} min={50} max={220} onChange={(logoScale) => setTheme({ logoScale })} format={(v) => `${v}%`} />
      </Section>

      <Section title="Canvas backdrop" icon={<Image className="size-3.5" />}>
        <SegmentedSwatches
          label="Backdrop"
          options={BACKDROPS.map((backdrop) => ({ id: backdrop.id, label: backdrop.label, colors: backdrop.colors }))}
          value={theme.backdrop}
          onChange={(value) => setTheme({ backdrop: value as typeof theme.backdrop, backdropAssetId: null })}
          testId="backdrop-grid"
        />
        <input
          ref={wallFileRef}
          type="file"
          accept="image/*"
          className="hidden"
          data-testid="wallpaper-file"
          onChange={(event) => void handleUpload('background', event.target.files?.[0])}
        />
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-sm flex-1" onClick={() => wallFileRef.current?.click()}>
            <Upload className="size-3.5" />
            Upload wallpaper
          </button>
          {wallpaperUrl ? (
            <img src={wallpaperUrl} alt="Custom wallpaper" className="size-9 rounded-lg border border-white/10 object-cover" />
          ) : null}
        </div>
      </Section>
    </div>
  )
}

function ThemePreview({ kind, accent }: { kind: string; accent: string }) {
  return (
    <div className="relative h-14 w-full overflow-hidden rounded-lg bg-gradient-to-br from-ink-800 to-ink-950">
      <div className="absolute inset-x-2 top-2 h-6 rounded bg-white/[0.04]" />
      {kind === 'glass' ? (
        <div className="absolute bottom-2 left-2 flex items-center gap-1 rounded-md border border-white/10 bg-black/50 px-1.5 py-1">
          <span className="size-1 rounded-full" style={{ background: accent }} />
          <span className="h-0.5 w-6 rounded-full bg-white/70" />
          <span className="h-0.5 w-4 rounded-full bg-white/30" />
        </div>
      ) : null}
      {kind === 'broadcast' ? (
        <div className="absolute inset-x-2 bottom-2">
          <div className="h-1 w-full" style={{ background: accent }} />
          <div className="mt-1 h-3 w-2/3 bg-black/70" />
          <div className="mt-0.5 h-0.5 w-1/2 rounded bg-white/40" />
        </div>
      ) : null}
      {kind === 'pill' ? (
        <div className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full border border-white/10 bg-black/60 px-2 py-1">
          <span className="size-1 rounded-full" style={{ background: accent }} />
          <span className="h-0.5 w-8 rounded-full bg-white/70" />
        </div>
      ) : null}
      {kind === 'editorial' ? (
        <div className="absolute bottom-2 left-2">
          <div className="h-0.5 w-4 rounded" style={{ background: accent }} />
          <div className="mt-1 font-serif text-[8px] text-white">Aa</div>
          <div className="mt-0.5 h-0.5 w-8 rounded bg-white/30" />
        </div>
      ) : null}
    </div>
  )
}
