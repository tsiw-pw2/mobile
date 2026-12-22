import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, loadStoredToken, setSessionExpiredHandler, setToken } from '@/api/client';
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

// Intervalo entre tentativas de restaurar a sessão quando a API não responde.
const RESTORE_RETRY_MS = 5_000;

// A API recusou a sessão (token inválido, conta bloqueada ou removida). Qualquer outro erro é temporário.
function isSessionRejected(e: unknown): boolean {
  return e instanceof ApiError && [401, 403, 404].includes(e.status);
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  // Há um token guardado, mas a API ainda não respondeu para o validar.
  const [restorePending, setRestorePending] = useState(false);

  // Ao arrancar, restaurar a sessão guardada e validar o token com GET /users/me.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await loadStoredToken();
      if (token) {
        try {
          const me = await services.getProfile();
          if (!cancelled) setProfile(me);
        } catch (e) {
          // Sem rede, o token fica guardado e voltamos a tentar; só o apagamos se a API o recusar.
          if (isSessionRejected(e)) await setToken(null);
          else if (!cancelled) setRestorePending(true);
        }
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Recuperar a sessão sozinha quando a API voltar a responder (para se o utilizador entrar entretanto).
  useEffect(() => {
    if (!restorePending || profile) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const retry = async () => {
      try {
        const me = await services.getProfile();
        if (cancelled) return;
        setProfile(me);
        setRestorePending(false);
      } catch (e) {
        if (cancelled) return;
        if (isSessionRejected(e)) {
          setRestorePending(false);
          await setToken(null);
        } else {
          timer = setTimeout(retry, RESTORE_RETRY_MS);
        }
      }
    };
    timer = setTimeout(retry, RESTORE_RETRY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [restorePending, profile]);

  useEffect(() => {
    setSessionExpiredHandler(() => setProfile(null));
    return () => setSessionExpiredHandler(null);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setRestorePending(false);
    await services.login(email, password);
    setProfile(await services.getProfile());
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string, birthDate: string) => {
    setRestorePending(false);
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
