const RECORDINGS_DIR = 'recordings'

async function recordingsDir(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory()
  return root.getDirectoryHandle(RECORDINGS_DIR, { create: true })
}

export type RecordingChunk =
  | { type: 'write'; data: Uint8Array<ArrayBuffer>; position?: number }
  | Uint8Array<ArrayBuffer>

export type RecordingWritable = {
  writable: WritableStream<RecordingChunk> | FileSystemWritableFileStream
  flush: () => Promise<void>
  fileName: string
}

function createWorkerWritable(fileName: string): Promise<RecordingWritable> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../workers/opfsWriter.worker.ts', import.meta.url), { type: 'module' })
    let nextId = 0
    const pending = new Map<number, { resolve: () => void; reject: (error: Error) => void }>()
    let closed = false
    let fatalError: Error | null = null
    let streamController: WritableStreamDefaultController | null = null

    const rejectAll = (error: Error) => {
      for (const entry of pending.values()) entry.reject(error)
      pending.clear()
    }

    const failWorker = (error: Error) => {
      if (!fatalError) fatalError = error
      rejectAll(fatalError)
      streamController?.error(fatalError)
      if (!closed) {
        closed = true
        worker.terminate()
      }
    }

    const send = (message: Record<string, unknown>): Promise<void> => {
      if (fatalError) return Promise.reject(fatalError)
      if (closed) return Promise.resolve()
      const id = ++nextId
      return new Promise((res, rej) => {
        pending.set(id, { resolve: res, reject: rej })
        worker.postMessage({ ...message, id })
      })
    }

    const closeWorker = async () => {
      if (fatalError) throw fatalError
      if (closed) return
      try {
        await send({ type: 'close' })
      } finally {
        closed = true
        worker.terminate()
      }
    }

    worker.onmessage = (event: MessageEvent<{ type: string; id: number; message?: string }>) => {
      const { type, id, message } = event.data
      const entry = pending.get(id)
      if (!entry) {
        if (type === 'error') failWorker(new Error(message || 'OPFS write failed'))
        return
      }
      pending.delete(id)
      if (type === 'error') {
        const error = new Error(message || 'OPFS write failed')
        entry.reject(error)
        failWorker(error)
      } else {
        entry.resolve()
      }
    }

    worker.onerror = () => {
      failWorker(new Error('OPFS writer worker failed'))
    }

    void send({ type: 'open', dirName: RECORDINGS_DIR, fileName })
      .then(() => {
        const writable = new WritableStream<RecordingChunk>({
          start(controller) {
            streamController = controller
          },
          write(chunk) {
            const data = chunk instanceof Uint8Array ? chunk : chunk.data
            const position = chunk instanceof Uint8Array ? undefined : chunk.position
            return send({ type: 'write', data, position })
          },
          close() {
            return closeWorker()
          },
          abort() {
            return closeWorker().catch(() => undefined)
          },
        })
        resolve({
          writable,
          flush: () => send({ type: 'flush' }).catch(() => undefined),
          fileName,
        })
      })
      .catch((error) => {
        const err = error instanceof Error ? error : new Error('OPFS writer setup failed')
        failWorker(err)
        reject(err)
      })
  })
}

export async function createRecordingWritable(fileName: string): Promise<RecordingWritable> {
  if (typeof Worker !== 'undefined') {
    try {
      return await createWorkerWritable(fileName)
    } catch {
      /* fall back to FileSystemWritableFileStream when SyncAccessHandle is unavailable */
    }
  }
  const dir = await recordingsDir()
  const handle = await dir.getFileHandle(fileName, { create: true })
  const writable = await handle.createWritable()
  return { writable, flush: async () => undefined, fileName }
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
