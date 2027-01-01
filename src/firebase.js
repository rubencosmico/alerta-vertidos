import { initializeApp } from 'firebase/app';
import {
  getAuth,
  connectAuthEmulator,
  signInAnonymously,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  connectFirestoreEmulator
} from 'firebase/firestore';
import { getStorage, connectStorageEmulator } from 'firebase/storage';

export const parseFirebaseConfig = (raw) => {
  if (!raw || typeof raw !== 'string') return null;
  let cleaned = raw.trim();
  if (
    cleaned.length >= 2 &&
    ((cleaned.startsWith("'") && cleaned.endsWith("'")) ||
      (cleaned.startsWith('"') && cleaned.endsWith('"')))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  const validate = (obj) =>
    obj &&
    typeof obj === 'object' &&
    typeof obj.apiKey === 'string' &&
    obj.apiKey.trim().length > 0 &&
    typeof obj.projectId === 'string' &&
    obj.projectId.trim().length > 0
      ? obj
      : null;

  try {
    return validate(JSON.parse(cleaned));
  } catch {
    try {
      const normalized = cleaned
        .replace(/([{,]\s*)([A-Za-z_$][\w$]*)(\s*:)/g, '$1"$2"$3')
        .replace(/,\s*}/g, '}');
      return validate(JSON.parse(normalized));
    } catch {
      return null;
    }
  }
};

export const formatAuthError = (err) => {
  const code = err?.code || '';
  const messages = {
    'auth/operation-not-allowed':
      'El método de acceso no está activado en Firebase Authentication (activa Anónimo / Google en Firebase Console).',
    'auth/admin-restricted-operation':
      'El método de acceso no está activado en Firebase Authentication (activa Anónimo / Google en Firebase Console).',
    'auth/unauthorized-domain':
      'Dominio no autorizado en Firebase Authentication.',
    'auth/popup-blocked':
      'El navegador bloqueó la ventana emergente de Google. Permite ventanas emergentes e inténtalo de nuevo.',
    'auth/popup-closed-by-user':
      'Inicio de sesión con Google cancelado.',
    'auth/cancelled-popup-request':
      'Inicio de sesión con Google cancelado.',
    'auth/network-request-failed':
      'Error de red al conectar con Firebase. Comprueba tu conexión.',
    'auth/invalid-credential':
      'Correo o contraseña incorrectos.',
    'auth/wrong-password':
      'Correo o contraseña incorrectos.',
    'auth/user-not-found':
      'Correo o contraseña incorrectos.',
    'auth/email-already-in-use':
      'Ya existe una cuenta registrada con ese correo.',
    'auth/weak-password':
      'La contraseña debe tener al menos 6 caracteres.',
    'permission-denied':
      'Permiso denegado al guardar en Firestore. Revisa tu sesión o las reglas de seguridad.'
  };
  return messages[code] || err?.message || 'Ha ocurrido un error inesperado.';
};

const rawConfig = import.meta.env.VITE_FIREBASE_CONFIG;
const parsedConfig = parseFirebaseConfig(rawConfig);
const explicitEmulatorFlag = import.meta.env.VITE_USE_EMULATORS;

export const isEmulatorMode =
  explicitEmulatorFlag === 'true' ||
  (!parsedConfig && explicitEmulatorFlag !== 'false');

if (!isEmulatorMode && !parsedConfig) {
  console.error('VITE_FIREBASE_CONFIG inválido o vacío en modo producción.');
}

const firebaseConfig = isEmulatorMode
  ? {
      apiKey: 'demo-api-key',
      authDomain: 'demo-alerta-vertidos.firebaseapp.com',
      projectId: 'demo-alerta-vertidos',
      storageBucket: 'demo-alerta-vertidos.appspot.com',
      messagingSenderId: '000000000000',
      appId: '1:000000000000:web:demo'
    }
  : (parsedConfig || {});

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
});
export const storage = getStorage(app);

if (isEmulatorMode && typeof window !== 'undefined') {
  try {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8089);
    connectStorageEmulator(storage, '127.0.0.1', 9199);
  } catch {
    // Emulators already connected during HMR
  }
}

export const ensureSignedIn = async () => {
  if (auth.currentUser) return auth.currentUser;
  const cred = await signInAnonymously(auth);
  return cred.user;
};

export const signInWithGoogle = async () => {
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
};

export const signInWithEmail = async (email, password) => {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
};

export const registerWithEmail = async (email, password, displayName = '') => {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (displayName.trim()) {
    await updateProfile(cred.user, { displayName: displayName.trim() });
  }
  return cred.user;
};

export const signOutUser = async () => {
  await signOut(auth);
  return ensureSignedIn();
};

export { onAuthStateChanged };
