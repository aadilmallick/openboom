const RECORDINGS_DIR = 'recordings'

export function opfsSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.storage?.getDirectory
}

async function recordingsDir(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory()
  return root.getDirectoryHandle(RECORDINGS_DIR, { create: true })
}

export async function createRecordingWritable(
  fileName: string,
): Promise<{ writable: FileSystemWritableFileStream; fileName: string }> {
  const dir = await recordingsDir()
  const handle = await dir.getFileHandle(fileName, { create: true })
  const writable = await handle.createWritable()
  return { writable, fileName }
}

export async function getRecordingFile(fileName: string): Promise<File | null> {
  try {
    const dir = await recordingsDir()
    const handle = await dir.getFileHandle(fileName)
    return await handle.getFile()
  } catch {
    return null
  }
}

export async function deleteRecordingFile(fileName: string): Promise<void> {
  try {
    const dir = await recordingsDir()
    await dir.removeEntry(fileName)
  } catch {
    /* file already gone */
  }
}

export async function listRecordingFiles(): Promise<string[]> {
  if (!opfsSupported()) return []
  const dir = await recordingsDir()
  const names: string[] = []
  for await (const [name] of (dir as unknown as AsyncIterable<[string, FileSystemHandle]>)) {
    names.push(name)
  }
  return names
}

export async function fileBytes(fileName: string): Promise<number> {
  const file = await getRecordingFile(fileName)
  return file?.size ?? 0
}

export async function estimateStorage(): Promise<{ usage: number; quota: number }> {
  try {
    const estimate = await navigator.storage.estimate()
    return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 }
  } catch {
    return { usage: 0, quota: 0 }
  }
}

export async function persistStorage(): Promise<void> {
  try {
    await navigator.storage.persist()
  } catch {
    /* best effort */
  }
}
