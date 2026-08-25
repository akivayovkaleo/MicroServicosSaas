'use client';

/**
 * Firebase client SDK — browser side only.
 *
 * The browser is used for authentication and nothing else: every read and
 * write goes through our API routes, which run the Admin SDK behind an
 * ownership check. That keeps tenant isolation in one place instead of
 * spreading it across security rules and client queries, and it keeps the
 * public booking page from ever holding a Firestore handle.
 */

import { type FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  type Auth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

export function getFirebaseApp(): FirebaseApp {
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase não está configurado. Preencha as variáveis NEXT_PUBLIC_FIREBASE_* no arquivo .env.local (veja o .env.example).',
    );
  }
  return getApps().length ? getApp() : initializeApp(firebaseConfig);
}

let emulatorConnected = false;

export function getFirebaseAuth(): Auth {
  const auth = getAuth(getFirebaseApp());

  // Local development against `firebase emulators:start`. Unset in production,
  // where the real Auth service is used.
  const emulatorHost = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST;
  if (emulatorHost && !emulatorConnected) {
    emulatorConnected = true;
    connectAuthEmulator(auth, `http://${emulatorHost}`, { disableWarnings: true });
  }

  return auth;
}

export {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
};
export type { User };
