import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, loadStoredToken, setSessionExpiredHandler, setToken } from '@/api/client';
import { clearAccountData, keys } from '@/api/queries';
import { queryClient } from '@/api/queryClient';
import { forgetSnapshot, restoreSnapshot, startSnapshot } from '@/api/snapshot';
import * as services from '@/api/services';
import type { Profile } from '@/api/types';

type AuthState = {
  ready: boolean;
  // A sessão acabou sem ser o utilizador a sair (token recusado): a app avisa e pede novo login.
  sessionExpired: boolean;
  clearSessionExpired: () => void;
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

// O perfil decide se há sessão: pedimo-lo sempre de novo, sem repetir em silêncio.
function fetchProfile(): Promise<Profile> {
  return queryClient.fetchQuery({ queryKey: keys.profile, queryFn: services.getProfile, staleTime: 0, retry: false });
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  // Há um token guardado, mas a API ainda não respondeu para o validar.
  const [restorePending, setRestorePending] = useState(false);

  // Ao arrancar, restaurar a sessão guardada e validar o token com GET /users/me.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await loadStoredToken();
      if (token) {
        await restoreSnapshot();
        try {
          const me = await fetchProfile();
          if (!cancelled) setProfile(me);
        } catch (e) {
          // Sem rede, o token fica guardado e voltamos a tentar; só o apagamos se a API o recusar.
          if (isSessionRejected(e)) {
            await setToken(null);
            clearAccountData(queryClient);
            await forgetSnapshot();
          } else if (!cancelled) {
            // Entra com o último perfil conhecido: dá para registar recolhas sem rede.
            setProfile(queryClient.getQueryData<Profile>(keys.profile) ?? null);
            setRestorePending(true);
          }
        }
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Fechar a sessão local e largar os dados da conta que saiu.
  const endSession = useCallback((expired: boolean) => {
    setProfile(null);
    setSessionExpired(expired);
    setRestorePending(false);
    clearAccountData(queryClient);
    void forgetSnapshot();
  }, []);

  // Recuperar a sessão sozinha quando a API voltar a responder (para se o utilizador entrar ou sair entretanto).
  useEffect(() => {
    if (!restorePending) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const retry = async () => {
      try {
        const me = await fetchProfile();
        if (cancelled) return;
        setProfile(me);
        setRestorePending(false);
      } catch (e) {
        if (cancelled) return;
        if (isSessionRejected(e)) {
          setRestorePending(false);
          await setToken(null);
          endSession(true);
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
  }, [restorePending, endSession]);

  // O perfil em cache acompanha o do ecrã (ex.: depois de o editar) e vai na cópia local.
  useEffect(() => {
    if (!profile) return;
    queryClient.setQueryData(keys.profile, profile);
    startSnapshot();
  }, [profile]);

  useEffect(() => {
    setSessionExpiredHandler(() => endSession(true));
    return () => setSessionExpiredHandler(null);
  }, [endSession]);

  const clearSessionExpired = useCallback(() => setSessionExpired(false), []);

  const signIn = useCallback(async (email: string, password: string) => {
    setRestorePending(false);
    setSessionExpired(false);
    await services.login(email, password);
    // Outra vez ao entrar: ecrãs ainda abertos ao sair podem ter deixado dados da conta anterior.
    clearAccountData(queryClient);
    setProfile(await fetchProfile());
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string, birthDate: string) => {
    setRestorePending(false);
    setSessionExpired(false);
    await services.register(name, email, password, birthDate);
    clearAccountData(queryClient);
    setProfile(await fetchProfile());
  }, []);

  const signOut = useCallback(async () => {
    try {
      await services.logout();
    } catch {
      // Mesmo sem resposta da API, a sessão local é terminada.
    }
    endSession(false);
  }, [endSession]);

  const refreshProfile = useCallback(async () => {
    setProfile(await fetchProfile());
  }, []);

  const value = useMemo(
    () => ({ ready, sessionExpired, clearSessionExpired, profile, signIn, signUp, signOut, refreshProfile, setProfile }),
    [ready, sessionExpired, clearSessionExpired, profile, signIn, signUp, signOut, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
