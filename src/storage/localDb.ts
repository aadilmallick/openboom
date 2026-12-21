import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { AssetKind } from '../types/studio'
import { useRuntimeStore, type RecordingMeta } from '../store/useRuntimeStore'

export type AssetRecord = {
  id?: number
  kind: AssetKind
  name: string
  type: string
  blob: Blob
  createdAt: number
}

/** Written while a take is in flight so a crash or reload can recover it. */
export type TakeSession = {
  id: string
  fileName: string
  startedAt: number
  elapsed: number
  fps: number
  extension: 'mp4' | 'webm'
  mimeType: string
  clips: number[]
}

interface OpenBoomDB extends DBSchema {
  assets: {
    key: number
    value: AssetRecord
    indexes: { 'by-kind': AssetKind }
  }
  recordings: {
    key: string
    value: RecordingMeta
    indexes: { 'by-created': number }
  }
  sessions: {
    key: string
    value: TakeSession
    indexes: { 'by-started': number }
  }
}

let dbPromise: Promise<IDBPDatabase<OpenBoomDB>> | null = null
let pendingCloseUnsubscribe: (() => void) | null = null

function closeOnIdle(db: IDBPDatabase<OpenBoomDB>, promise: Promise<IDBPDatabase<OpenBoomDB>>) {
  if (useRuntimeStore.getState().recording === 'idle') {
    db.close()
    if (dbPromise === promise) dbPromise = null
    return
  }
  if (pendingCloseUnsubscribe) return
  pendingCloseUnsubscribe = useRuntimeStore.subscribe((state) => {
    if (state.recording !== 'idle') return
    pendingCloseUnsubscribe?.()
    pendingCloseUnsubscribe = null
    db.close()
    if (dbPromise === promise) dbPromise = null
  })
}

function getDb() {
  if (!dbPromise) {
    const promise = openDB<OpenBoomDB>('openboom', 2, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('assets')) {
          const store = db.createObjectStore('assets', { keyPath: 'id', autoIncrement: true })
          store.createIndex('by-kind', 'kind')
        }
        if (!db.objectStoreNames.contains('recordings')) {
          const store = db.createObjectStore('recordings', { keyPath: 'id' })
          store.createIndex('by-created', 'createdAt')
        }
        if (!db.objectStoreNames.contains('sessions')) {
          const store = db.createObjectStore('sessions', { keyPath: 'id' })
          store.createIndex('by-started', 'startedAt')
        }
      },
      blocked() {
        useRuntimeStore
          .getState()
          .toast('Close or reload older OpenBoom tabs to finish updating local storage', 'info')
      },
      blocking() {
        void promise.then((db) => closeOnIdle(db, promise))
      },
      terminated() {
        if (dbPromise === promise) dbPromise = null
      },
    })
    dbPromise = promise
  }
  return dbPromise
}

export async function putAsset(asset: AssetRecord): Promise<number> {
  const db = await getDb()
  return (await db.add('assets', asset)) as number
}

export async function getAsset(id: number): Promise<AssetRecord | undefined> {
  const db = await getDb()
  return db.get('assets', id)
}

export async function listAssets(kind?: AssetKind): Promise<AssetRecord[]> {
  const db = await getDb()
  const records = kind ? await db.getAllFromIndex('assets', 'by-kind', kind) : await db.getAll('assets')
  return records.sort((a, b) => b.createdAt - a.createdAt)
}

export async function deleteAsset(id: number): Promise<void> {
  const db = await getDb()
  await db.delete('assets', id)
}

export async function saveRecordingMeta(meta: RecordingMeta): Promise<void> {
  const db = await getDb()
  await db.put('recordings', meta)
}

export async function getRecordingMeta(id: string): Promise<RecordingMeta | undefined> {
  const db = await getDb()
  return db.get('recordings', id)
}

export async function listRecordingMeta(): Promise<RecordingMeta[]> {
  const db = await getDb()
  const all = await db.getAll('recordings')
  return all.sort((a, b) => b.createdAt - a.createdAt)
}

export async function deleteRecordingMeta(id: string): Promise<void> {
  const db = await getDb()
  await db.delete('recordings', id)
}

export async function saveTakeSession(session: TakeSession): Promise<void> {
  const db = await getDb()
  await db.put('sessions', session)
}

export async function listTakeSessions(): Promise<TakeSession[]> {
  const db = await getDb()
  const all = await db.getAll('sessions')
  return all.sort((a, b) => b.startedAt - a.startedAt)
}

export async function deleteTakeSession(id: string): Promise<void> {
  const db = await getDb()
  await db.delete('sessions', id)
}
