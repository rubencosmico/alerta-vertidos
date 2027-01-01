import {
  savePendingPhoto,
  getAllPendingPhotos,
  deletePendingPhoto,
  savePendingEnrich,
  getAllPendingEnrich,
  deletePendingEnrich
} from './db.js';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { fetchGeoEnrich } from './geoEnrichClient.js';

export const createOfflineQueue = ({ storage, db, onCountChange = () => {} }) => {
  let isSyncing = false;

  const refreshCount = async () => {
    try {
      const [photos, enriches] = await Promise.all([
        getAllPendingPhotos(),
        getAllPendingEnrich()
      ]);
      onCountChange(photos.length + enriches.length);
    } catch {
      onCountChange(0);
    }
  };

  const enqueuePhoto = async ({ id, reportId, storagePath, dataUrl, tag = 'general', scope = 'public' }) => {
    await savePendingPhoto({ id, reportId, storagePath, dataUrl, tag, scope, createdAt: Date.now() });
    await refreshCount();
  };

  const enqueueEnrich = async ({ reportId, lat, lng }) => {
    await savePendingEnrich({ reportId, lat, lng, createdAt: Date.now() });
    await refreshCount();
  };

  const processQueue = async () => {
    if (isSyncing || !navigator.onLine || !storage || !db) return;
    isSyncing = true;
    try {
      const photos = await getAllPendingPhotos();
      for (const item of photos) {
        if (!navigator.onLine) break;
        try {
          const storageRef = ref(storage, item.storagePath);
          await uploadString(storageRef, item.dataUrl, 'data_url');
          const url = await getDownloadURL(storageRef);

          if (item.scope === 'public') {
            const reportRef = doc(db, 'reports', item.reportId);
            const snap = await getDoc(reportRef);
            if (snap.exists()) {
              const current = Array.isArray(snap.data().publicPhotos) ? snap.data().publicPhotos : [];
              const next = [...current.filter((p) => p.url !== url), { url, tag: item.tag }].slice(0, 3);
              await updateDoc(reportRef, { publicPhotos: next, syncStatus: 'synced' });
            }
          } else if (item.scope === 'private') {
            const evRef = doc(db, 'privateEvidence', item.reportId);
            const snap = await getDoc(evRef);
            if (snap.exists()) {
              const current = Array.isArray(snap.data().photos) ? snap.data().photos : [];
              const next = [...current.filter((p) => p.url !== url), { url, tag: item.tag }].slice(0, 3);
              await updateDoc(evRef, { photos: next });
            }
          }
          await deletePendingPhoto(item.id);
        } catch (err) {
          console.warn('Error sincronizando foto offline', item.id, err);
        }
      }

      const enriches = await getAllPendingEnrich();
      for (const item of enriches) {
        if (!navigator.onLine) break;
        try {
          const geo = await fetchGeoEnrich(item.lat, item.lng);
          if (geo && (geo.cadastralRef || geo.municipalityName)) {
            await updateDoc(doc(db, 'reports', item.reportId), {
              municipalityCode: geo.municipalityCode || null,
              municipalityName: geo.municipalityName || null,
              province: geo.province || null,
              placeName: geo.placeName || null,
              cadastralRef: geo.cadastralRef || null,
              cadastralPolygon: geo.cadastralPolygon || null,
              cadastralParcel: geo.cadastralParcel || null,
              syncStatus: 'synced'
            });
            await deletePendingEnrich(item.reportId);
          }
        } catch (err) {
          console.warn('Error enriqueciendo reporte offline', item.reportId, err);
        }
      }
    } finally {
      isSyncing = false;
      await refreshCount();
    }
  };

  return { refreshCount, enqueuePhoto, enqueueEnrich, processQueue };
};
