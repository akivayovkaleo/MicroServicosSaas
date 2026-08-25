import 'server-only';

import { NextResponse } from 'next/server';
import type { ZodTypeAny, output as ZodOutput } from 'zod';

import { ConfigError, adminAuth, db } from './firebase-admin';
import type { Store } from '../types';
import { storeFromDoc } from './serialize';

/** An error whose message is safe to show the end user. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function jsonOk<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(data as object, init);
}

export function jsonError(status: number, message: string, code?: string): NextResponse {
  return NextResponse.json({ error: message, code }, { status });
}

/**
 * Wraps a route handler so every failure comes back as JSON the UI can show,
 * and unexpected ones never leak a stack trace to the browser.
 */
export function route<Args extends unknown[]>(
  handler: (...args: Args) => Promise<NextResponse>,
): (...args: Args) => Promise<NextResponse> {
  return async (...args: Args) => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof ApiError) {
        return jsonError(error.status, error.message, error.code);
      }
      if (error instanceof ConfigError) {
        console.error('[config]', error.message);
        return jsonError(500, error.message, 'config');
      }
      console.error('[api]', error);
      return jsonError(
        500,
        'Algo deu errado do nosso lado. Tente novamente em instantes.',
        'internal',
      );
    }
  };
}

/** Parses and validates a JSON body, turning schema errors into 400s. */
export async function parseBody<S extends ZodTypeAny>(
  request: Request,
  schema: S,
): Promise<ZodOutput<S>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ApiError(400, 'Corpo da requisição inválido.');
  }

  const result = schema.safeParse(raw);
  if (!result.success) {
    const first = result.error.issues[0];
    const field = first?.path.join('.');
    throw new ApiError(400, field ? `${field}: ${first.message}` : (first?.message ?? 'Dados inválidos.'));
  }
  return result.data;
}

export interface AuthedUser {
  uid: string;
  email: string | null;
}

/** Reads and verifies the Firebase ID token sent by the admin panel. */
export async function requireUser(request: Request): Promise<AuthedUser> {
  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

  if (!token) {
    throw new ApiError(401, 'Sessão expirada. Entre novamente.', 'unauthenticated');
  }

  try {
    const decoded = await adminAuth().verifyIdToken(token);
    return { uid: decoded.uid, email: decoded.email ?? null };
  } catch {
    throw new ApiError(401, 'Sessão expirada. Entre novamente.', 'unauthenticated');
  }
}

/**
 * The tenant boundary: a request may only touch a store its caller owns.
 * Every admin route goes through here before reading or writing anything.
 */
export async function requireStoreOwner(
  request: Request,
  storeId: string,
): Promise<{ user: AuthedUser; store: Store }> {
  const user = await requireUser(request);
  const snapshot = await db().collection('stores').doc(storeId).get();

  if (!snapshot.exists) {
    throw new ApiError(404, 'Estabelecimento não encontrado.', 'store_not_found');
  }

  const store = storeFromDoc(snapshot.id, snapshot.data() ?? {});
  if (store.ownerUid !== user.uid) {
    throw new ApiError(403, 'Você não tem acesso a este estabelecimento.', 'forbidden');
  }

  return { user, store };
}
