import { refreshLibrary } from './library'
import {
  deleteTakeSession,
  getRecordingMeta,
  listTakeSessions,
  saveRecordingMeta,
  type TakeSession,
} from '../storage/localDb'
import { estimateStorage, getRecordingFile } from '../storage/opfs'
import { useRuntimeStore, type RecordingMeta } from '../store/useRuntimeStore'

type DurationProbe = { ok: boolean; duration: number }

let recoveryInFlight: Promise<RecordingMeta[]> | null = null

/** Reads duration by letting Chrome sniff the container; truncated MP4s often still play. */
function probeDuration(file: File): Promise<DurationProbe> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    let settled = false
    const finish = (result: DurationProbe) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      URL.revokeObjectURL(url)
      video.removeAttribute('src')
      resolve(result)
    }
    video.addEventListener('loadedmetadata', () => {
      finish({ ok: true, duration: Number.isFinite(video.duration) ? video.duration : 0 })
    })
    video.addEventListener('error', () => finish({ ok: false, duration: 0 }))
    const timer = window.setTimeout(() => {
      finish({ ok: false, duration: 0 })
    }, 4000)
    video.src = url
  })
}

function metaFromSession(session: TakeSession, file: File, duration: number): RecordingMeta {
  return {
    id: session.id,
    title: `Recovered · ${new Date(session.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`,
    durationSec: Math.max(0.3, duration || session.elapsed),
    sizeBytes: file.size,
    createdAt: session.startedAt,
    fileName: session.fileName,
    mimeType: session.mimeType,
    extension: session.extension,
    clips: session.clips,
    thumbnail: '',
    hasAudio: false,
    videoCodec: session.extension === 'webm' ? 'VP9' : 'H.264',
  }
}

const activeTakeIds = new Set<string>()

function takeLockName(sessionId: string): string {
  return `openboom:take:${sessionId}`
}

/**
 * Holds an exclusive lock for a live recording session so another tab's startup
 * recovery will not delete or promote its journal while it is still active.
 */
export function acquireTakeLock(sessionId: string): () => void {
  activeTakeIds.add(sessionId)
  let released = false
  let releaseLock: (() => void) | null = null

  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    void navigator.locks
      .request(takeLockName(sessionId), () => {
        if (released) return Promise.resolve()
        return new Promise<void>((resolve) => {
          releaseLock = resolve
        })
      })
      .catch(() => undefined)
  }

  return () => {
    released = true
    activeTakeIds.delete(sessionId)
    releaseLock?.()
    releaseLock = null
  }
}

async function recoverSessionIfUnowned(session: TakeSession): Promise<RecordingMeta | null> {
  if (activeTakeIds.has(session.id)) return null

  const recover = async (): Promise<RecordingMeta | null> => {
    if (activeTakeIds.has(session.id)) return null
    const existing = await getRecordingMeta(session.id)
    if (existing) {
      await deleteTakeSession(session.id).catch(() => undefined)
      return null
    }
    const file = await getRecordingFile(session.fileName)
    // Under ~8 KB there is no usable payload (e.g. the writer never flushed).
    if (!file || file.size < 8192) {
      await deleteTakeSession(session.id)
      return null
    }
    const probe = await probeDuration(file)
    if (!probe.ok) return null
    const meta = metaFromSession(session, file, probe.duration)
    await saveRecordingMeta(meta)
    await deleteTakeSession(session.id).catch(() => undefined)
    return meta
  }

  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request(takeLockName(session.id), { ifAvailable: true }, async (lock) => {
      if (!lock) return null
      return recover()
    })
  }
  return recover()
}

async function runRecovery(): Promise<RecordingMeta[]> {
  const sessions = await listTakeSessions()
  if (sessions.length === 0) return []

  const recovered: RecordingMeta[] = []
  for (const session of sessions) {
    const meta = await recoverSessionIfUnowned(session)
    if (meta) recovered.push(meta)
  }

  if (recovered.length > 0) {
    const runtime = useRuntimeStore.getState()
    await refreshLibrary()
    runtime.upsertRecording(recovered[0])
    runtime.toast(
      recovered.length === 1
        ? 'Recovered a take that was cut short'
        : `Recovered ${recovered.length} takes that were cut short`,
      'success',
    )
  }
  return recovered
}

/**
 * Takes are written to OPFS as the take runs, but only finalized on Stop. If the
 * tab dies first, the file is still on disk — this promotes anything playable
 * back into the library.
 */
export async function recoverUnfinishedTakes(): Promise<RecordingMeta[]> {
  if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return []
  if (recoveryInFlight) return recoveryInFlight

  const task = (async () => {
    if (navigator.locks?.request) {
      return navigator.locks.request('openboom:recover-unfinished-takes', () => runRecovery())
    }
    return runRecovery()
  })().finally(() => {
    if (recoveryInFlight === task) recoveryInFlight = null
  })

  recoveryInFlight = task
  return task
}

export async function freeDiskBytes(): Promise<number> {
  const { usage, quota } = await estimateStorage()
  if (!quota) return Number.POSITIVE_INFINITY
  return Math.max(0, quota - usage)
}
