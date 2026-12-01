import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { AssetKind } from '../types/studio'
import type { RecordingMeta } from '../store/useRuntimeStore'

export type AssetRecord = {
  id?: number
  kind: AssetKind
  name: string
  type: string
  blob: Blob
  createdAt: number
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
}

let dbPromise: Promise<IDBPDatabase<OpenBoomDB>> | null = null

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<OpenBoomDB>('openboom', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('assets')) {
          const store = db.createObjectStore('assets', { keyPath: 'id', autoIncrement: true })
          store.createIndex('by-kind', 'kind')
        }
        if (!db.objectStoreNames.contains('recordings')) {
          const store = db.createObjectStore('recordings', { keyPath: 'id' })
          store.createIndex('by-created', 'createdAt')
        }
      },
    })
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

export async function listRecordingMeta(): Promise<RecordingMeta[]> {
  const db = await getDb()
  const all = await db.getAll('recordings')
  return all.sort((a, b) => b.createdAt - a.createdAt)
}

export async function deleteRecordingMeta(id: string): Promise<void> {
  const db = await getDb()
  await db.delete('recordings', id)
}
