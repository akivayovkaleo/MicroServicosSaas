'use client';

import { DEMO_OWNER_UID } from './seed';
import { readJson, removeKey, writeJson } from './storage';

/**
 * Sessão do modo demonstração.
 *
 * Um "login" que não valida nada e vive no navegador. Existe para que o fluxo
 * do painel — entrar, sair, trocar de conta — possa ser percorrido sem
 * Firebase Auth. Nada aqui protege coisa alguma, e é justamente por isso que
 * só roda quando o Firebase não está configurado.
 */

export interface DemoUser {
  uid: string;
  email: string;
  displayName: string;
}

const SESSION_KEY = 'session';
const ACCOUNTS_KEY = 'accounts';

interface DemoAccount extends DemoUser {
  password: string;
}

/** Conta pré-criada, dona da loja de demonstração. */
export const DEMO_ACCOUNT: DemoAccount = {
  uid: DEMO_OWNER_UID,
  email: 'demo@agenda.app',
  password: 'demo1234',
  displayName: 'Ana Souza',
};

function accounts(): DemoAccount[] {
  const stored = readJson<DemoAccount[]>(ACCOUNTS_KEY, []);
  return stored.some((account) => account.uid === DEMO_ACCOUNT.uid)
    ? stored
    : [DEMO_ACCOUNT, ...stored];
}

export function demoCurrentUser(): DemoUser | null {
  return readJson<DemoUser | null>(SESSION_KEY, null);
}

export function demoSignIn(email: string, password: string): DemoUser {
  const account = accounts().find(
    (entry) => entry.email.toLowerCase() === email.trim().toLowerCase(),
  );

  if (!account || account.password !== password) {
    throw new Error('E-mail ou senha incorretos.');
  }

  const user: DemoUser = {
    uid: account.uid,
    email: account.email,
    displayName: account.displayName,
  };
  writeJson(SESSION_KEY, user);
  return user;
}

export function demoSignUp(email: string, password: string, displayName: string): DemoUser {
  const list = accounts();
  const normalized = email.trim().toLowerCase();

  if (list.some((entry) => entry.email.toLowerCase() === normalized)) {
    throw new Error('Já existe uma conta com este e-mail.');
  }
  if (password.length < 6) {
    throw new Error('A senha precisa ter pelo menos 6 caracteres.');
  }

  const account: DemoAccount = {
    uid: `demo_${Date.now().toString(36)}`,
    email: email.trim(),
    password,
    displayName: displayName.trim() || 'Você',
  };

  writeJson(ACCOUNTS_KEY, [...list, account]);

  const user: DemoUser = {
    uid: account.uid,
    email: account.email,
    displayName: account.displayName,
  };
  writeJson(SESSION_KEY, user);
  return user;
}

/** Entra direto como dono da loja de demonstração, sem digitar nada. */
export function demoSignInAsDemo(): DemoUser {
  return demoSignIn(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password);
}

export function demoSignOut(): void {
  removeKey(SESSION_KEY);
}
