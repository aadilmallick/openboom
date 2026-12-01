import type { ReactNode } from 'react'
import { cn } from '../lib/format'

export function Section({
  title,
  icon,
  action,
  children,
  className,
}: {
  title: string
  icon?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('space-y-3', className)}>
      <header className="flex items-center justify-between gap-2">
        <h3 className="section-title">
          {icon}
          {title}
        </h3>
        {action}
      </header>
      {children}
    </section>
  )
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  disabled,
  testId,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  format?: (value: number) => string
  disabled?: boolean
  testId?: string
}) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <label className={cn('block space-y-1.5', disabled && 'opacity-50')}>
      <span className="flex items-center justify-between text-[11px] text-ink-300">
        <span>{label}</span>
        <span className="font-mono text-[10px] text-ink-400">{format ? format(value) : value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={label}
        data-testid={testId}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ '--range-progress': `${Math.max(0, Math.min(100, pct))}%` } as React.CSSProperties}
      />
    </label>
  )
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
  testId,
  className,
}: {
  options: { id: T; label: string }[]
  value: T
  onChange: (value: T) => void
  label: string
  testId?: string
  className?: string
}) {
  return (
    <div role="group" aria-label={label} data-testid={testId} className={cn('seg w-full', className)}>
      {options.map((option) => (
        <button
          key={String(option.id)}
          type="button"
          aria-pressed={option.id === value}
          data-active={option.id === value}
          data-testid={testId ? `${testId}-${option.id}` : undefined}
          onClick={() => onChange(option.id)}
          className="seg-item"
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({
  label,
  checked,
  onChange,
  hint,
  testId,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  hint?: string
  testId?: string
}) {
  return (
    <div className="row">
      <div className="min-w-0">
        <p className="text-[12px] font-medium text-ink-200">{label}</p>
        {hint ? <p className="text-[10px] text-ink-500">{hint}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        data-on={checked}
        data-testid={testId}
        onClick={() => onChange(!checked)}
        className="toggle"
      >
        <span className="toggle-knob" />
      </button>
    </div>
  )
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  testId,
  maxLength,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  testId?: string
  maxLength?: number
}) {
  return (
    <label className="block space-y-1.5">
      <span className="label block">{label}</span>
      <input
        className="field"
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-label={label}
        data-testid={testId}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

export function SegmentedSwatches({
  label,
  options,
  value,
  onChange,
  testId,
}: {
  label: string
  options: { id: string; label: string; colors?: string[] }[]
  value: string
  onChange: (value: string) => void
  testId?: string
}) {
  return (
    <div role="group" aria-label={label} data-testid={testId} className="grid grid-cols-3 gap-2">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={option.id === value}
          aria-label={option.label}
          title={option.label}
          onClick={() => onChange(option.id)}
          className={cn(
            'group relative h-14 overflow-hidden rounded-xl border text-left transition',
            option.id === value
              ? 'border-brand-400/80 ring-2 ring-brand-500/25'
              : 'border-white/10 hover:border-white/25',
          )}
        >
          <span
            className="absolute inset-0"
            style={{
              background: option.colors
                ? `linear-gradient(135deg, ${option.colors.join(', ')})`
                : 'linear-gradient(135deg,#1a1f2b,#0c0f16)',
            }}
          />
          <span className="absolute inset-x-0 bottom-0 bg-black/55 px-2 py-1 text-[10px] font-medium text-white/90 backdrop-blur">
            {option.label}
          </span>
        </button>
      ))}
    </div>
  )
}

export function Chip({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: 'neutral' | 'live' | 'ok' | 'warn' | 'brand'
  className?: string
}) {
  const tones: Record<string, string> = {
    neutral: 'border-white/10 bg-white/[0.04] text-ink-300',
    live: 'border-live-500/40 bg-live-500/15 text-live-400',
    ok: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
    warn: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
    brand: 'border-brand-400/35 bg-brand-500/15 text-brand-300',
  }
  return <span className={cn('chip', tones[tone], className)}>{children}</span>
}

export function EmptyState({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/10 px-6 py-10 text-center">
      <span className="flex size-10 items-center justify-center rounded-xl bg-white/[0.05] text-ink-400">{icon}</span>
      <p className="text-sm font-medium text-ink-200">{title}</p>
      <p className="max-w-[36ch] text-xs text-ink-500">{body}</p>
    </div>
  )
}

export function Meter({ level, label }: { level: number; label: string }) {
  const bars = 18
  const active = Math.round(level * bars)
  return (
    <div className="flex items-center gap-2">
      <span className="w-10 shrink-0 text-[10px] uppercase tracking-wider text-ink-500">{label}</span>
      <div className="flex h-2 flex-1 items-end gap-[3px]" aria-hidden="true">
        {Array.from({ length: bars }).map((_, index) => (
          <span
            key={index}
            className={cn(
              'h-full flex-1 rounded-full transition-colors',
              index < active ? (index > bars - 4 ? 'bg-live-500' : 'bg-emerald-400/80') : 'bg-white/[0.08]',
            )}
          />
        ))}
      </div>
    </div>
  )
}
