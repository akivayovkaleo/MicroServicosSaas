'use client';

import { getFirebaseAuth } from '../firebase';

/**
 * Browser-side API client.
 *
 * Two rules keep the UI honest: every failure becomes an `ApiClientError`
 * carrying a message written for the end user, and every admin call attaches a
 * fresh Firebase ID token so an expired session fails loudly instead of
 * silently returning nothing.
 */

export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }

  get isUnauthenticated(): boolean {
    return this.status === 401;
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let data: unknown = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const payload = data as { error?: string; code?: string } | null;
    throw new ApiClientError(
      response.status,
      payload?.error ?? 'Não foi possível completar a operação. Tente novamente.',
      payload?.code,
    );
  }

  return data as T;
}

function networkError(error: unknown): never {
  if (error instanceof ApiClientError) throw error;
  throw new ApiClientError(
    0,
    'Sem conexão com o servidor. Verifique sua internet e tente novamente.',
  );
}

/** Public endpoints — no token, no auth bundle needed. */
export async function publicFetch<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const response = await fetch(path, {
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    });
    return await parseResponse<T>(response);
  } catch (error) {
    return networkError(error);
  }
}

async function idToken(): Promise<string> {
  const user = getFirebaseAuth().currentUser;
  if (!user) {
    throw new ApiClientError(401, 'Sessão expirada. Entre novamente.', 'unauthenticated');
  }
  return user.getIdToken();
}

/** Authenticated endpoints. */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const token = await idToken();
    const response = await fetch(path, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    });
    return await parseResponse<T>(response);
  } catch (error) {
    return networkError(error);
  }
}

export function apiGet<T>(path: string): Promise<T> {
  return apiFetch<T>(path);
}

export function apiPost<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) });
}

export function apiPatch<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
}

export function apiDelete<T>(path: string): Promise<T> {
  return apiFetch<T>(path, { method: 'DELETE' });
}

/** Multipart upload; the browser sets its own Content-Type boundary. */
export async function apiUpload<T>(path: string, form: FormData): Promise<T> {
  try {
    const token = await idToken();
    const response = await fetch(path, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    return await parseResponse<T>(response);
  } catch (error) {
    return networkError(error);
  }
}

/** Turns any thrown value into something safe to render. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiClientError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'Algo deu errado. Tente novamente.';
}
