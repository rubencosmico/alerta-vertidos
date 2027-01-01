import {
  collection,
  doc,
  addDoc,
  setDoc,
  getDoc,
  updateDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  increment,
  arrayUnion
} from 'firebase/firestore';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { db, storage, ensureSignedIn } from '../firebase.js';
import { findCleanedNearbyReports } from '../utils/hotspotUtils.js';
import { isHazardousSelection } from '../utils/wasteCatalog.js';

export const subscribeReports = (onData, onError = () => {}) => {
  const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onData(items);
    },
    onError
  );
};

export const fetchReportById = async (reportId) => {
  const snap = await getDoc(doc(db, 'reports', reportId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
};

export const subscribeReportEvents = (reportId, onData) => {
  const q = query(
    collection(db, 'reports', reportId, 'events'),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    () => onData([])
  );
};

export const subscribeDossiers = (onData) => {
  const q = query(collection(db, 'dossiers'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    () => onData([])
  );
};

const uploadDataUrlSafe = async ({ storagePath, dataUrl }) => {
  const photoRef = ref(storage, storagePath);
  await uploadString(photoRef, dataUrl, 'data_url');
  return getDownloadURL(photoRef);
};

export const createReport = async ({
  payload,
  publicPhotos = [],
  privatePhotos = [],
  privateNotes = '',
  existingReports = [],
  offlineQueue = null
}) => {
  const user = await ensureSignedIn();
  const reportRef = doc(collection(db, 'reports'));
  const reportId = reportRef.id;

  const cleanedNearby = findCleanedNearbyReports(payload.location, existingReports, 50);
  const isRecurrence = cleanedNearby.length > 0;
  const baseRecurrenceCount = isRecurrence
    ? Math.max(...cleanedNearby.map((e) => parseInt(e.report.recurrenceCount, 10) || 0)) + 1
    : 0;

  const uploadedPublic = [];
  let pendingPhotos = false;

  for (let i = 0; i < Math.min(publicPhotos.length, 3); i += 1) {
    const item = publicPhotos[i];
    const storagePath = `public-reports/${reportId}/${Date.now()}_${i}.jpg`;
    if (navigator.onLine) {
      try {
        const url = await uploadDataUrlSafe({ storagePath, dataUrl: item.dataUrl });
        uploadedPublic.push({ url, tag: item.tag || 'general' });
        continue;
      } catch {
        // Fallback to offline queue
      }
    }
    pendingPhotos = true;
    await offlineQueue?.enqueuePhoto({
      id: `pub_${reportId}_${i}`,
      reportId,
      storagePath,
      dataUrl: item.dataUrl,
      tag: item.tag || 'general',
      scope: 'public'
    });
  }

  const hasPrivate = privatePhotos.length > 0 || Boolean(privateNotes.trim());
  const privacyMode = payload.privacyMode === 'named' ? 'named' : 'anonymous';
  const publicLabel =
    privacyMode === 'named' && String(payload.reporterPublicLabel || '').trim()
      ? String(payload.reporterPublicLabel).trim().slice(0, 80)
      : 'Ciudadano anónimo';

  const needsEnrich = !payload.cadastralRef && !payload.municipalityName;

  const reportDoc = {
    location: {
      lat: payload.location.lat,
      lng: payload.location.lng,
      acc: typeof payload.location.acc === 'number' ? payload.location.acc : null
    },
    municipalityCode: payload.municipalityCode || '03065',
    municipalityName: payload.municipalityName || 'Elche / Elx',
    province: payload.province || 'Alicante',
    placeName: payload.placeName || null,
    cadastralRef: payload.cadastralRef || null,
    cadastralPolygon: payload.cadastralPolygon || null,
    cadastralParcel: payload.cadastralParcel || null,
    inWatercourse: Boolean(payload.inWatercourse),
    wasteTypes: payload.wasteTypes,
    isHazardous: isHazardousSelection(payload.wasteTypes),
    volume: payload.volume,
    vehicleAccess: payload.vehicleAccess,
    description: payload.description ? String(payload.description).trim().slice(0, 1000) : null,
    publicPhotos: uploadedPublic,
    hasPrivateEvidence: hasPrivate,
    status: isRecurrence ? 'reoccurred' : 'open',
    confirmationsCount: 1,
    recurrenceCount: baseRecurrenceCount,
    lastNotifiedChannels: [],
    reporterId: user.uid,
    reporterPublicLabel: publicLabel,
    privacyMode,
    syncStatus: pendingPhotos ? 'pending_photos' : (needsEnrich ? 'pending_enrich' : 'synced'),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastConfirmedAt: serverTimestamp(),
    cleanedAt: null
  };

  await setDoc(reportRef, reportDoc);

  if (needsEnrich && offlineQueue) {
    await offlineQueue.enqueueEnrich({
      reportId,
      lat: payload.location.lat,
      lng: payload.location.lng
    });
  }

  if (hasPrivate) {
    const uploadedPrivate = [];
    for (let i = 0; i < Math.min(privatePhotos.length, 3); i += 1) {
      const item = privatePhotos[i];
      const storagePath = `private-evidence/${user.uid}/${reportId}/${Date.now()}_${i}.jpg`;
      if (navigator.onLine) {
        try {
          const url = await uploadDataUrlSafe({ storagePath, dataUrl: item.dataUrl });
          uploadedPrivate.push({ url, tag: item.tag || 'evidencia_privada' });
          continue;
        } catch {
          // Fallback to offline queue
        }
      }
      await offlineQueue?.enqueuePhoto({
        id: `priv_${reportId}_${i}`,
        reportId,
        storagePath,
        dataUrl: item.dataUrl,
        tag: item.tag || 'evidencia_privada',
        scope: 'private'
      });
    }

    await setDoc(doc(db, 'privateEvidence', reportId), {
      reportId,
      reporterId: user.uid,
      notes: privateNotes.trim().slice(0, 1000) || null,
      photos: uploadedPrivate,
      createdAt: serverTimestamp()
    });
  }

  if (isRecurrence) {
    await addDoc(collection(db, 'reports', reportId, 'events'), {
      type: 'reoccurred',
      channel: null,
      notes: `Reaparición detectada a menos de 50 m de un vertido previamente limpiado.`,
      photoUrl: null,
      actorId: user.uid,
      actorLabel: publicLabel,
      createdAt: serverTimestamp()
    });
  }

  return { id: reportId, isRecurrence, ...reportDoc };
};

export const confirmReportStillThere = async (reportId, { worsened = false, notes = '', actorLabel = 'Ciudadano anónimo' } = {}) => {
  const user = await ensureSignedIn();
  await updateDoc(doc(db, 'reports', reportId), {
    confirmationsCount: increment(1),
    lastConfirmedAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  await addDoc(collection(db, 'reports', reportId, 'events'), {
    type: worsened ? 'worsened' : 'confirm_still_there',
    channel: null,
    notes: notes.trim().slice(0, 500) || null,
    photoUrl: null,
    actorId: user.uid,
    actorLabel,
    createdAt: serverTimestamp()
  });
};

export const markReportCleaned = async (reportId, { photoDataUrl = null, notes = '', actorLabel = 'Ciudadano anónimo' } = {}) => {
  const user = await ensureSignedIn();
  let photoUrl = null;
  if (photoDataUrl && navigator.onLine) {
    try {
      photoUrl = await uploadDataUrlSafe({
        storagePath: `public-reports/${reportId}/cleaned_${Date.now()}.jpg`,
        dataUrl: photoDataUrl
      });
    } catch {
      photoUrl = null;
    }
  }
  await updateDoc(doc(db, 'reports', reportId), {
    status: 'cleaned_verified',
    cleanedAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  await addDoc(collection(db, 'reports', reportId, 'events'), {
    type: 'cleaned_verified',
    channel: null,
    notes: notes.trim().slice(0, 500) || 'Limpieza verificada en campo.',
    photoUrl,
    actorId: user.uid,
    actorLabel,
    createdAt: serverTimestamp()
  });
};

export const recordChannelNotification = async (reportId, { channel, label = '', actorLabel = 'Ciudadano anónimo' }) => {
  const user = await ensureSignedIn();
  const statusUpdate = ['whatsapp_ute', 'whatsapp_omac', 'seprona_email', 'uma_email', 'alertcops_copy'].includes(channel)
    ? { status: 'notified_agile' }
    : {};
  await updateDoc(doc(db, 'reports', reportId), {
    ...statusUpdate,
    lastNotifiedChannels: arrayUnion(channel),
    updatedAt: serverTimestamp()
  });
  await addDoc(collection(db, 'reports', reportId, 'events'), {
    type: 'notified_channel',
    channel,
    notes: label ? `Aviso lanzado vía ${label}` : null,
    photoUrl: null,
    actorId: user.uid,
    actorLabel,
    createdAt: serverTimestamp()
  });
};

export const createDossier = async ({
  orgId,
  orgName,
  municipalityCode = '03065',
  title,
  reportIds,
  targetBodies,
  registryNumber = ''
}) => {
  const user = await ensureSignedIn();
  const status = registryNumber.trim() ? 'filed' : 'draft';
  const refDoc = await addDoc(collection(db, 'dossiers'), {
    orgId,
    orgName,
    municipalityCode,
    title: String(title || 'Dossier de Vertidos').trim().slice(0, 160),
    reportIds,
    targetBodies,
    registryNumber: registryNumber.trim() || null,
    status,
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  if (status === 'filed') {
    for (const reportId of reportIds) {
      await updateDoc(doc(db, 'reports', reportId), {
        status: 'filed_formal',
        lastNotifiedChannels: arrayUnion(`dossier_${refDoc.id}`),
        updatedAt: serverTimestamp()
      });
      await addDoc(collection(db, 'reports', reportId, 'events'), {
        type: 'added_to_dossier',
        channel: 'rec_instancia',
        notes: `Incluido en denuncia formal "${title}" (Reg: ${registryNumber.trim()})`,
        photoUrl: null,
        actorId: user.uid,
        actorLabel: orgName,
        createdAt: serverTimestamp()
      });
    }
  }
  return refDoc.id;
};
