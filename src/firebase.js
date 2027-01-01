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

const rawConfig = import.meta.env.VITE_FIREBASE_CONFIG;
let parsedConfig = null;
if (rawConfig) {
  try {
    parsedConfig = JSON.parse(rawConfig);
  } catch {
    parsedConfig = null;
  }
}

export const isEmulatorMode =
  import.meta.env.VITE_USE_EMULATORS === 'true' || !parsedConfig;

const firebaseConfig = isEmulatorMode
  ? {
      apiKey: 'demo-api-key',
      authDomain: 'demo-alerta-vertidos.firebaseapp.com',
      projectId: 'demo-alerta-vertidos',
      storageBucket: 'demo-alerta-vertidos.appspot.com',
      messagingSenderId: '000000000000',
      appId: '1:000000000000:web:demo'
    }
  : parsedConfig;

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
