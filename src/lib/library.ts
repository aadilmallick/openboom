import { listRecordingMeta, deleteRecordingMeta } from '../storage/localDb'
import { deleteRecordingFile, estimateStorage, getRecordingFile } from '../storage/opfs'
import { useRuntimeStore, type RecordingMeta } from '../store/useRuntimeStore'

export async function refreshLibrary(): Promise<RecordingMeta[]> {
  const runtime = useRuntimeStore.getState()
  const metas = await listRecordingMeta()
  const alive: RecordingMeta[] = []
  for (const meta of metas) {
    const file = await getRecordingFile(meta.fileName)
    if (!file) {
      await deleteRecordingMeta(meta.id)
      continue
    }
    alive.push({ ...meta, sizeBytes: file.size })
  }
  runtime.setRecordings(alive)
  const storage = await estimateStorage()
  runtime.setStorage(storage.usage, storage.quota)
  return alive
}

export async function removeRecording(meta: RecordingMeta): Promise<void> {
  await deleteRecordingFile(meta.fileName)
  await deleteRecordingMeta(meta.id)
  useRuntimeStore.getState().removeRecording(meta.id)
  await refreshLibrary()
}
