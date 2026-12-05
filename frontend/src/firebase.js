import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  GithubAuthProvider,
} from 'firebase/auth';

// Public Firebase Web App configuration loaded strictly from Vite environment variables.
// Never place Firebase service account keys or private credentials in frontend code.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'trafficpulse-dhaka.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'trafficpulse-dhaka',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'trafficpulse-dhaka.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export const firebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
);

let app = null;
let auth = null;
let githubProvider = null;

if (firebaseConfigured) {
  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  githubProvider = new GithubAuthProvider();
  githubProvider.addScope('read:user');
  githubProvider.addScope('user:email');
  githubProvider.setCustomParameters({ allow_signup: 'false' });
  // Keep developer session persistent across page reloads in /internal-portal/*
  setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn('[Auth] Could not set browserLocalPersistence:', err.message);
  });
}

export { app, auth, githubProvider };

