'use client';

import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { isDemoMode } from '@/lib/demo/config';
import {
  DEMO_ACCOUNT,
  demoCurrentUser,
  demoSignIn,
  demoSignInAsDemo,
  demoSignOut,
  demoSignUp,
  type DemoUser,
} from '@/lib/demo/auth';
import { authErrorMessage } from '@/lib/client/auth-errors';
import {
  createUserWithEmailAndPassword,
  getFirebaseAuth,
  isFirebaseConfigured,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from '@/lib/firebase';

/**
 * Autenticação, nos dois modos.
 *
 * As telas nunca falam com o Firebase nem com a sessão simulada diretamente —
 * chamam sempre este contexto. É o que permite o mesmo formulário de login
 * funcionar com um projeto Firebase configurado ou sem nada configurado.
 */

export interface SessionUser {
  uid: string;
  email: string | null;
  displayName: string | null;
}

interface AuthState {
  user: SessionUser | null;
  loading: boolean;
  /** Preenchido só quando o Firebase está configurado mas quebrado. */
  configError: string | null;
  isDemo: boolean;
  demoCredentials: { email: string; password: string } | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  loginAsDemo: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

function fromDemo(user: DemoUser | null): SessionUser | null {
  return user ? { uid: user.uid, email: user.email, displayName: user.displayName } : null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);

  // isDemoMode() lê variáveis públicas; resolver no efeito evita divergência
  // entre o HTML do servidor e a primeira renderização do navegador.
  useEffect(() => {
    if (isDemoMode()) {
      setDemo(true);
      setUser(fromDemo(demoCurrentUser()));
      setLoading(false);
      return;
    }

    if (!isFirebaseConfigured()) {
      setConfigError(
        'O Firebase não está configurado. Copie o .env.example para .env.local, ou deixe as variáveis em branco para usar o modo demonstração.',
      );
      setLoading(false);
      return;
    }

    try {
      return onAuthStateChanged(getFirebaseAuth(), (nextUser) => {
        setUser(
          nextUser
            ? {
                uid: nextUser.uid,
                email: nextUser.email,
                displayName: nextUser.displayName,
              }
            : null,
        );
        setLoading(false);
      });
    } catch (error) {
      setConfigError(error instanceof Error ? error.message : 'Falha ao iniciar o Firebase.');
      setLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    if (isDemoMode()) {
      setUser(fromDemo(demoSignIn(email, password)));
      return;
    }
    try {
      await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
    } catch (error) {
      throw new Error(authErrorMessage(error));
    }
  }, []);

  const signup = useCallback(async (name: string, email: string, password: string) => {
    if (isDemoMode()) {
      setUser(fromDemo(demoSignUp(email, password, name)));
      return;
    }
    try {
      const credential = await createUserWithEmailAndPassword(
        getFirebaseAuth(),
        email.trim(),
        password,
      );
      if (name.trim()) await updateProfile(credential.user, { displayName: name.trim() });
    } catch (error) {
      throw new Error(authErrorMessage(error));
    }
  }, []);

  const loginAsDemo = useCallback(async () => {
    setUser(fromDemo(demoSignInAsDemo()));
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    if (isDemoMode()) {
      throw new Error('No modo demonstração não há e-mail para redefinir. Use demo@agenda.app / demo1234.');
    }
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email.trim());
    } catch (error) {
      throw new Error(authErrorMessage(error));
    }
  }, []);

  const logout = useCallback(async () => {
    if (isDemoMode()) {
      demoSignOut();
      setUser(null);
    } else {
      await signOut(getFirebaseAuth());
    }
    router.replace('/login');
  }, [router]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      configError,
      isDemo: demo,
      demoCredentials: demo
        ? { email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password }
        : null,
      login,
      signup,
      loginAsDemo,
      resetPassword,
      logout,
    }),
    [user, loading, configError, demo, login, signup, loginAsDemo, resetPassword, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth precisa estar dentro de <AuthProvider>.');
  return context;
}
