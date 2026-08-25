'use client';

import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import {
  getFirebaseAuth,
  isFirebaseConfigured,
  onAuthStateChanged,
  signOut,
  type User,
} from '@/lib/firebase';

interface AuthState {
  user: User | null;
  loading: boolean;
  /** Set when Firebase itself is missing from the environment. */
  configError: string | null;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  user: null,
  loading: true,
  configError: null,
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured()) {
      setConfigError(
        'O Firebase não está configurado. Copie o .env.example para .env.local e preencha as variáveis NEXT_PUBLIC_FIREBASE_*.',
      );
      setLoading(false);
      return;
    }

    try {
      return onAuthStateChanged(getFirebaseAuth(), (nextUser) => {
        setUser(nextUser);
        setLoading(false);
      });
    } catch (error) {
      setConfigError(error instanceof Error ? error.message : 'Falha ao iniciar o Firebase.');
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(getFirebaseAuth());
    router.replace('/login');
  }, [router]);

  const value = useMemo(
    () => ({ user, loading, configError, logout }),
    [user, loading, configError, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
