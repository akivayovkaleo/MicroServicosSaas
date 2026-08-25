import 'server-only';

import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

/**
 * Admin SDK singleton.
 *
 * Serverless functions are recycled constantly, so initialisation is lazy and
 * memoised on the module, and the credentials come from environment variables
 * only — nothing has to be clicked in the Firebase console for the app to run.
 */

const ADMIN_APP_NAME = 'agenda-saas-admin';

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

function readPrivateKey(): string {
  const raw = process.env.FIREBASE_PRIVATE_KEY ?? '';
  // .env files keep the key on one line with literal \n; some hosts paste it
  // wrapped in quotes. Accept both shapes.
  const unquoted = raw.replace(/^["']|["']$/g, '');
  return unquoted.replace(/\\n/g, '\n');
}

export function isAdminConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY,
  );
}

export function getAdminApp(): App {
  if (getApps().some((app) => app.name === ADMIN_APP_NAME)) {
    return getApp(ADMIN_APP_NAME);
  }

  if (!isAdminConfigured()) {
    throw new ConfigError(
      'Credenciais do Firebase Admin ausentes. Defina FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL e FIREBASE_PRIVATE_KEY (veja o .env.example).',
    );
  }

  return initializeApp(
    {
      credential: cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: readPrivateKey(),
      }),
      storageBucket: storageBucketName(),
    },
    ADMIN_APP_NAME,
  );
}

export function storageBucketName(): string {
  return (
    process.env.FIREBASE_STORAGE_BUCKET ??
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ??
    `${process.env.FIREBASE_PROJECT_ID}.appspot.com`
  );
}

let firestoreInstance: Firestore | null = null;

export function db(): Firestore {
  if (!firestoreInstance) {
    firestoreInstance = getFirestore(getAdminApp());
    firestoreInstance.settings({ ignoreUndefinedProperties: true });
  }
  return firestoreInstance;
}

export function adminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function bucket() {
  return getStorage(getAdminApp()).bucket(storageBucketName());
}

export { FieldValue };
