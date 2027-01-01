const DB_NAME = 'alerta-vertidos-offline';
const DB_VERSION = 1;
const STORE_PHOTOS = 'pending_photos';
const STORE_ENRICH = 'pending_enrich';

const openDb = () =>
  new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no disponible'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_ENRICH)) {
        db.createObjectStore(STORE_ENRICH, { keyPath: 'reportId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const runStoreOp = async (storeName, mode, op) => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = op(store);
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
  });
};

export const savePendingPhoto = (item) =>
  runStoreOp(STORE_PHOTOS, 'readwrite', (store) => store.put(item));

export const getAllPendingPhotos = () =>
  runStoreOp(STORE_PHOTOS, 'readonly', (store) => store.getAll()).then((rows) => rows || []);

export const deletePendingPhoto = (id) =>
  runStoreOp(STORE_PHOTOS, 'readwrite', (store) => store.delete(id));

export const savePendingEnrich = (item) =>
  runStoreOp(STORE_ENRICH, 'readwrite', (store) => store.put(item));

export const getAllPendingEnrich = () =>
  runStoreOp(STORE_ENRICH, 'readonly', (store) => store.getAll()).then((rows) => rows || []);

export const deletePendingEnrich = (reportId) =>
  runStoreOp(STORE_ENRICH, 'readwrite', (store) => store.delete(reportId));
