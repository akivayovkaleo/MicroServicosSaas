'use client';

import { DEMO_NAMESPACE } from './config';

/**
 * Acesso ao localStorage tolerante a falhas.
 *
 * Renderização no servidor, aba anônima, cota estourada e navegador com
 * armazenamento bloqueado são situações normais — nenhuma delas pode derrubar
 * a tela. Toda leitura tem um valor padrão e toda escrita pode falhar em
 * silêncio.
 */

function key(name: string): string {
  return `${DEMO_NAMESPACE}:${name}`;
}

export function readJson<T>(name: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;

  try {
    const raw = window.localStorage.getItem(key(name));
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJson(name: string, value: unknown): boolean {
  if (typeof window === 'undefined') return false;

  try {
    window.localStorage.setItem(key(name), JSON.stringify(value));
    return true;
  } catch {
    // Cota cheia ou armazenamento bloqueado: a tela segue com o dado em memória.
    return false;
  }
}

export function removeKey(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key(name));
  } catch {
    // nada a fazer
  }
}

/** Apaga tudo que a demo gravou, sem tocar em outras chaves do domínio. */
export function clearDemoData(): void {
  if (typeof window === 'undefined') return;

  try {
    const doomed: string[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const name = window.localStorage.key(index);
      if (name?.startsWith(DEMO_NAMESPACE)) doomed.push(name);
    }
    for (const name of doomed) window.localStorage.removeItem(name);
  } catch {
    // nada a fazer
  }
}

/** Id curto e legível, suficiente para dados que vivem em um navegador só. */
export function demoId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${random}`;
}
