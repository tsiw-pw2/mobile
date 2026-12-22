import { router, type Href } from 'expo-router';

// Destino a abrir depois de o visitante iniciar sessão (ex.: a campanha em que se queria inscrever).
let pendingRedirect: Href | null = null;

// Abre o ecrã de login; `redirect` é aberto automaticamente quando a sessão for iniciada.
export function openLogin(redirect?: Href, email?: string) {
  pendingRedirect = redirect ?? null;
  router.push({ pathname: '/login', params: email ? { email } : {} });
}

export function consumePendingRedirect(): Href | null {
  const target = pendingRedirect;
  pendingRedirect = null;
  return target;
}
