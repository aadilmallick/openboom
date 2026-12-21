/// <reference lib="webworker" />

type OpenMessage = { type: 'open'; id: number; dirName: string; fileName: string }
type WriteMessage = { type: 'write'; id: number; data: Uint8Array<ArrayBuffer>; position?: number }
type FlushMessage = { type: 'flush'; id: number }
type CloseMessage = { type: 'close'; id: number }
type Message = OpenMessage | WriteMessage | FlushMessage | CloseMessage

type SyncAccessHandle = {
  write: (buffer: BufferSource, options?: { at?: number }) => number
  flush: () => void
  close: () => void
  getSize: () => number
}

type SyncFileHandle = FileSystemFileHandle & {
  createSyncAccessHandle?: () => Promise<SyncAccessHandle>
}

let accessHandle: SyncAccessHandle | null = null
let cursor = 0
let dirty = false
let flushTimer: number | null = null

function startFlushTimer(): void {
  if (flushTimer !== null) return
  flushTimer = self.setInterval(() => {
    if (!accessHandle || !dirty) return
    try {
      accessHandle.flush()
      dirty = false
    } catch {
      /* handled on explicit flush/write */
    }
  }, 1000)
}

function stopFlushTimer(): void {
  if (flushTimer !== null) {
    self.clearInterval(flushTimer)
    flushTimer = null
  }
}

self.onmessage = async (event: MessageEvent<Message>) => {
  const message = event.data
  try {
    switch (message.type) {
      case 'open': {
        const root = await navigator.storage.getDirectory()
        const dir = await root.getDirectoryHandle(message.dirName, { create: true })
        const handle = (await dir.getFileHandle(message.fileName, { create: true })) as SyncFileHandle
        if (typeof handle.createSyncAccessHandle !== 'function') {
          throw new Error('SyncAccessHandle unavailable')
        }
        accessHandle = await handle.createSyncAccessHandle()
        cursor = accessHandle.getSize()
        dirty = false
        startFlushTimer()
        self.postMessage({ type: 'ack', id: message.id })
        return
      }
      case 'write': {
        if (!accessHandle) throw new Error('OPFS writer is not open')
        const at = typeof message.position === 'number' ? message.position : cursor
        let offset = 0
        while (offset < message.data.byteLength) {
          const view = offset === 0 ? message.data : message.data.subarray(offset)
          const written = accessHandle.write(view, { at: at + offset })
          if (written <= 0) {
            throw new Error('OPFS short write made no progress')
          }
          offset += written
        }
        cursor = at + offset
        dirty = true
        self.postMessage({ type: 'ack', id: message.id })
        return
      }
      case 'flush': {
        if (accessHandle && dirty) {
          accessHandle.flush()
          dirty = false
        }
        self.postMessage({ type: 'ack', id: message.id })
        return
      }
      case 'close': {
        stopFlushTimer()
        if (accessHandle) {
          if (dirty) {
            accessHandle.flush()
            dirty = false
          }
          accessHandle.close()
          accessHandle = null
        }
        self.postMessage({ type: 'ack', id: message.id })
        return
      }
    }
  } catch (error) {
    self.postMessage({
      type: 'error',
      id: message.id,
      message: error instanceof Error ? error.message : 'OPFS write failed',
    })
  }
}

export {}
