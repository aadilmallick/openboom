import { Pause, Play, Plus, RotateCcw, Timer } from 'lucide-react'
import { formatDuration } from '../../lib/format'
import { TIMER_MODES, TIMER_POSITIONS, TIMER_PRESETS } from '../../lib/options'
import { resetTimer, switchTimerMode, syncTimerDuration, toggleTimer, extendTimer } from '../../hooks/useTimer'
import { useRuntimeStore } from '../../store/useRuntimeStore'
import { useStudioStore } from '../../store/useStudioStore'
import { Section, Segmented, TextField } from '../ui'
import { cn } from '../../lib/format'

export function TimerTab() {
  const timer = useStudioStore((state) => state.timer)
  const setTimer = useStudioStore((state) => state.setTimer)
  const remaining = useRuntimeStore((state) => state.timerRemaining)
  const running = useRuntimeStore((state) => state.timerRunning)

  return (
    <div className="space-y-7">
      <Section title="On-canvas timer" icon={<Timer className="size-3.5" />}>
        <div className="rounded-2xl border border-white/[0.07] bg-gradient-to-br from-ink-850 to-ink-900 px-4 py-4 text-center">
          <p
            className={cn(
              'font-mono text-[38px] font-semibold tabular-nums leading-none',
              timer.mode === 'countdown' && remaining <= 10 && remaining > 0 ? 'text-live-400' : 'text-white',
            )}
            data-testid="timer-readout"
            data-running={running}
            data-mode={timer.mode}
          >
            {formatDuration(remaining)}
          </p>
          <p className="mt-2 truncate text-[10px] uppercase tracking-[0.18em] text-ink-500">
            {timer.topic || 'No topic'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            className={cn('btn btn-sm', running ? '' : 'btn-primary')}
            onClick={toggleTimer}
            aria-label={running ? 'Pause timer' : 'Start timer'}
            data-testid="timer-toggle"
          >
            {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            {running ? 'Pause' : 'Start'}
          </button>
          <button type="button" className="btn btn-sm" onClick={resetTimer} aria-label="Reset timer" data-testid="timer-reset">
            <RotateCcw className="size-3.5" />
            Reset
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={extendTimer}
            disabled={timer.mode !== 'countdown'}
            aria-label="Extend timer by one minute"
            data-testid="timer-extend"
          >
            <Plus className="size-3.5" />
            1 min
          </button>
        </div>

        <Segmented
          label="Timer mode"
          testId="timer-mode"
          options={TIMER_MODES}
          value={timer.mode}
          onChange={(mode) => {
            setTimer({ mode })
            switchTimerMode(mode, timer.durationSec)
          }}
        />

        <TextField label="Topic label" value={timer.topic} onChange={(topic) => setTimer({ topic })} testId="timer-topic" maxLength={40} />

        <div>
          <span className="label mb-1.5 block">Duration</span>
          <div className="grid grid-cols-5 gap-1.5">
            {TIMER_PRESETS.map((seconds) => (
              <button
                key={seconds}
                type="button"
                onClick={() => {
                  setTimer({ durationSec: seconds })
                  syncTimerDuration(seconds)
                }}
                aria-pressed={timer.durationSec === seconds}
                data-testid={`timer-preset-${seconds}`}
                className={cn(
                  'rounded-lg border px-1 py-1.5 text-[10px] font-medium transition',
                  timer.durationSec === seconds
                    ? 'border-brand-400/60 bg-brand-500/15 text-brand-100'
                    : 'border-white/10 bg-white/[0.03] text-ink-400 hover:border-white/20',
                )}
              >
                {seconds % 60 === 0 ? `${seconds / 60}m` : formatDuration(seconds)}
              </button>
            ))}
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="label block">Custom minutes</span>
          <input
            type="number"
            min={1}
            max={180}
            className="field"
            value={Math.round(timer.durationSec / 60)}
            aria-label="Custom duration in minutes"
            data-testid="timer-minutes"
            onChange={(event) => {
              const minutes = Math.max(1, Math.min(180, Number(event.target.value) || 1))
              setTimer({ durationSec: minutes * 60 })
              syncTimerDuration(minutes * 60)
            }}
          />
        </label>

        <div>
          <span className="label mb-1.5 block">Position</span>
          <Segmented
            label="Timer position"
            options={TIMER_POSITIONS}
            value={timer.position}
            onChange={(position) => setTimer({ position })}
          />
        </div>

        <p className="text-[10.5px] leading-relaxed text-ink-500">
          The pill sits top-right; fullscreen takes over the canvas for timeboxed segments. It pulses under ten seconds
          and animates into every recording and the Stage window.
        </p>
      </Section>
    </div>
  )
}
