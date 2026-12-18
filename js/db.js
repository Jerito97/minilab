// Tiny IndexedDB key/value store (favorites, my presets, counters).
// Falls back to localStorage if IndexedDB is unavailable.

let dbp = null;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open('minilab', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

export async function get(key, fallback) {
  try {
    const db = await open();
    return await new Promise((res, rej) => {
      const r = db.transaction('kv').objectStore('kv').get(key);
      r.onsuccess = () => res(r.result === undefined ? fallback : r.result);
      r.onerror = () => rej(r.error);
    });
  } catch {
    const v = localStorage.getItem('minilab:' + key);
    return v == null ? fallback : JSON.parse(v);
  }
}

export async function set(key, value) {
  try {
    const db = await open();
    await new Promise((res, rej) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(value, key);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
  } catch {
    localStorage.setItem('minilab:' + key, JSON.stringify(value));
  }
}
