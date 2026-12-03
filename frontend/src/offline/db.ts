const DB_NAME = 'kaoyan-study-offline'
const DB_VERSION = 1
const STORE_NAME = 'kv'
const memoryStore = new Map<string, unknown>()

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    let blocked = false
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => {
      if (blocked) request.result.close()
      else resolve(request.result)
    }
    request.onerror = () => reject(request.error ?? new Error('无法打开本地离线数据库'))
    request.onblocked = () => {
      blocked = true
      reject(new Error('本地离线数据库被其他页面占用'))
    }
  })
}

async function withStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => T): Promise<T> {
  const db = await openDatabase()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, mode)
      transaction.onabort = () => reject(transaction.error ?? new Error('本地离线数据库事务已中止'))
      try {
        const result = action(transaction.objectStore(STORE_NAME))
        transaction.oncomplete = () => resolve(result)
      } catch (error) {
        transaction.abort()
        reject(error)
      }
    })
  } finally {
    db.close()
  }
}

export async function kvRead(keys: readonly string[]): Promise<Map<string, unknown>> {
  const values = new Map<string, unknown>()
  if (typeof indexedDB === 'undefined') {
    for (const key of keys) values.set(key, memoryStore.get(key))
    return values
  }
  return withStore('readonly', store => {
    for (const key of keys) {
      const request = store.get(key)
      request.onsuccess = () => { values.set(key, request.result) }
    }
    return values
  })
}

/** Check ownership and store all slices and metadata within the same transaction. */
export async function kvWrite(
  values: Map<string, unknown>,
  ownerKey: string,
  keepExisting: (owner: unknown) => boolean,
  canWrite: () => boolean
): Promise<boolean> {
  if (typeof indexedDB === 'undefined') {
    if (!canWrite()) return false
    if (!keepExisting(memoryStore.get(ownerKey))) memoryStore.clear()
    for (const [key, value] of values) memoryStore.set(key, value)
    return true
  }
  const result = await withStore('readwrite', store => {
    const state = { written: false }
    const request = store.get(ownerKey)
    request.onsuccess = () => {
      if (!canWrite()) return
      if (!keepExisting(request.result)) store.clear()
      for (const [key, value] of values) store.put(value, key)
      state.written = true
    }
    return state
  })
  return result.written
}

export async function kvClear(canClear: () => boolean): Promise<void> {
  if (canClear()) memoryStore.clear()
  if (typeof indexedDB !== 'undefined') {
    await withStore('readwrite', store => {
      // 请求被调度后再比对：另一标签页可能已完成清理并写入新快照。
      store.count().onsuccess = () => { if (canClear()) store.clear() }
    })
  }
}
