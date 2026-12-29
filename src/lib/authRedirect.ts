import { router, type Href } from 'expo-router';

// Destino a abrir depois de o visitante iniciar sessão (ex.: a campanha em que se queria inscrever).
let pendingRedirect: Href | null = null;

// Abre o ecrã de login; `redirect` é aberto automaticamente quando a sessão for iniciada.
export function openLogin(redirect?: Href, email?: string) {
  pendingRedirect = redirect ?? null;
  router.push(loginHref(email));
}

// A partir de "Criar conta": troca de ecrã, para o registo não ficar por baixo depois de entrar.
export function switchToLogin(redirect?: Href, email?: string) {
  pendingRedirect = redirect ?? null;
  router.replace(loginHref(email));
}

// "Criar conta" a partir do login: leva a limpeza de onde se veio, para a inscrição seguir a seguir à conta.
export function switchToRegister() {
  const campaign = typeof pendingRedirect === 'string' ? /^\/campaign\/([^/?]+)$/.exec(pendingRedirect)?.[1] : undefined;
  router.replace({ pathname: '/register', params: campaign ? { campaign } : {} });
}

const loginHref = (email?: string): Href => ({ pathname: '/login', params: email ? { email } : {} });

export function consumePendingRedirect(): Href | null {
  const target = pendingRedirect;
  pendingRedirect = null;
  return target;
}
