import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadStoredToken, setSessionExpiredHandler, setToken } from '@/api/client';
import * as services from '@/api/services';
import type { Profile } from '@/api/types';

type AuthState = {
  ready: boolean;
  profile: Profile | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string, birthDate: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setProfile: (profile: Profile) => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);

  // Ao arrancar, restaurar a sessão guardada e validar o token com GET /users/me.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await loadStoredToken();
      if (token) {
        try {
          const me = await services.getProfile();
          if (!cancelled) setProfile(me);
        } catch {
          await setToken(null);
        }
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => setProfile(null));
    return () => setSessionExpiredHandler(null);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    await services.login(email, password);
    setProfile(await services.getProfile());
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string, birthDate: string) => {
    await services.register(name, email, password, birthDate);
    setProfile(await services.getProfile());
  }, []);

  const signOut = useCallback(async () => {
    try {
      await services.logout();
    } catch {
      // Mesmo sem resposta da API, a sessão local é terminada.
    }
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    setProfile(await services.getProfile());
  }, []);

  const value = useMemo(
    () => ({ ready, profile, signIn, signUp, signOut, refreshProfile, setProfile }),
    [ready, profile, signIn, signUp, signOut, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
