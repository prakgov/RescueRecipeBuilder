// A small store for CryptoKey objects. IndexedDB can hold a CryptoKey as-is,
// including a non-extractable one whose raw bytes no script can read, which
// localStorage (text only) can't. Interface: get(name), set(name, key),
// delete(name), all async; get resolves null when there's nothing stored.

const DB_NAME = 'fridgesaver-keys';
const STORE = 'keys';

function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** IndexedDB-backed vault, or null when IndexedDB isn't available (some private windows). */
export function createIndexedDbKeyVault(idb = globalThis.indexedDB) {
  if (!idb) return null;
  let dbPromise;
  const db = () => {
    dbPromise ??= new Promise((resolve, reject) => {
      const open = idb.open(DB_NAME, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(STORE);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    return dbPromise;
  };
  const tx = async (mode, fn) => fn((await db()).transaction(STORE, mode).objectStore(STORE));

  return {
    get: (name) => tx('readonly', (s) => request(s.get(name))).then((v) => v ?? null),
    set: (name, key) => tx('readwrite', (s) => request(s.put(key, name))),
    delete: (name) => tx('readwrite', (s) => request(s.delete(name))),
  };
}

/** In-memory vault for tests. */
export function createMemoryKeyVault() {
  const map = new Map();
  return {
    get: async (name) => map.get(name) ?? null,
    set: async (name, key) => void map.set(name, key),
    delete: async (name) => void map.delete(name),
  };
}
