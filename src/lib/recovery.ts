import { uid } from './format'
import { refreshLibrary } from './library'
import { deleteTakeSession, listTakeSessions, saveRecordingMeta, type TakeSession } from '../storage/localDb'
import { estimateStorage, getRecordingFile } from '../storage/opfs'
import { useRuntimeStore, type RecordingMeta } from '../store/useRuntimeStore'

/** Reads duration by letting Chrome sniff the container; truncated MP4s often still play. */
function probeDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    let settled = false
    const finish = (value: number) => {
      if (settled) return
      settled = true
      URL.revokeObjectURL(url)
      video.removeAttribute('src')
      resolve(value)
    }
    video.addEventListener('loadedmetadata', () => {
      finish(Number.isFinite(video.duration) ? video.duration : 0)
    })
    video.addEventListener('error', () => finish(0))
    window.setTimeout(() => finish(Number.isFinite(video.duration) ? video.duration : 0), 4000)
    video.src = url
  })
}

function metaFromSession(session: TakeSession, file: File, duration: number): RecordingMeta {
  return {
    id: uid('take'),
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

/**
 * Takes are written to OPFS as the take runs, but only finalized on Stop. If the
 * tab dies first, the file is still on disk — this promotes anything playable
 * back into the library.
 */
export async function recoverUnfinishedTakes(): Promise<RecordingMeta[]> {
  if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return []

  const sessions = await listTakeSessions()
  if (sessions.length === 0) return []

  const recovered: RecordingMeta[] = []
  for (const session of sessions) {
    const file = await getRecordingFile(session.fileName)
    // Under ~8 KB there is no usable payload (e.g. the writer never flushed).
    if (!file || file.size < 8192) {
      await deleteTakeSession(session.id)
      continue
    }
    const duration = await probeDuration(file)
    const meta = metaFromSession(session, file, duration)
    await saveRecordingMeta(meta)
    await deleteTakeSession(session.id)
    recovered.push(meta)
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

export async function freeDiskBytes(): Promise<number> {
  const { usage, quota } = await estimateStorage()
  if (!quota) return Number.POSITIVE_INFINITY
  return Math.max(0, quota - usage)
}
