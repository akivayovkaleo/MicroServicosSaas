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

/**
 * Memoised on globalThis, not on the module.
 *
 * Next.js bundles each route separately, so a module-level variable is *not*
 * shared between routes: the second route to run would get a fresh `null`,
 * call `settings()` on the already-initialised Firestore, and throw. The
 * global survives across bundles and across hot reloads in development.
 */
const FIRESTORE_KEY = Symbol.for('agenda-saas.firestore');

type GlobalWithFirestore = typeof globalThis & { [FIRESTORE_KEY]?: Firestore };

export function db(): Firestore {
  const scope = globalThis as GlobalWithFirestore;

  if (!scope[FIRESTORE_KEY]) {
    const instance = getFirestore(getAdminApp());

    // settings() may only be called once per Firestore instance, and only
    // before any other call on it. The instance itself is cached by the Admin
    // SDK per app, so another bundle may already have configured it — in which
    // case this throws and the existing (identical) settings are what we want.
    try {
      instance.settings({ ignoreUndefinedProperties: true });
    } catch {
      // Already initialised elsewhere; nothing to do.
    }

    scope[FIRESTORE_KEY] = instance;
  }

  return scope[FIRESTORE_KEY];
}

export function adminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function bucket() {
  return getStorage(getAdminApp()).bucket(storageBucketName());
}

export { FieldValue };
