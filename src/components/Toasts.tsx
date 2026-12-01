import { useEffect } from 'react'
import { CheckCircle2, Info, XCircle } from 'lucide-react'
import { cn } from '../lib/format'
import { useRuntimeStore, type Toast } from '../store/useRuntimeStore'

export function Toasts() {
  const toasts = useRuntimeStore((state) => state.toasts)
  const dismiss = useRuntimeStore((state) => state.dismissToast)

  return (
    <div className="pointer-events-none fixed bottom-5 left-5 z-[60] flex w-[320px] flex-col gap-2" aria-live="polite">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={() => dismiss(toast.id)} />
      ))}
    </div>
  )
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  useEffect(() => {
    const id = window.setTimeout(onDismiss, 4200)
    return () => window.clearTimeout(id)
  }, [onDismiss])

  const Icon = toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? XCircle : Info

  return (
    <div
      className={cn(
        'toast-in pointer-events-auto flex items-start gap-2 rounded-xl border px-3 py-2.5 text-[11.5px] shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl',
        toast.tone === 'success'
          ? 'border-emerald-400/25 bg-emerald-950/80 text-emerald-100'
          : toast.tone === 'error'
            ? 'border-live-500/30 bg-rose-950/80 text-rose-100'
            : 'border-white/10 bg-ink-900/90 text-ink-200',
      )}
      role="status"
    >
      <Icon className="mt-0.5 size-3.5 shrink-0" />
      <span className="leading-snug">{toast.message}</span>
    </div>
  )
}
