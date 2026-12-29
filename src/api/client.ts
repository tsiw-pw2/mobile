import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { API_URL } from '@/lib/config';
import type { Paginated } from './types';

const TOKEN_KEY = 'mariva.accessToken';

export const NETWORK_ERROR_MESSAGE =
  'Não foi possível ligar. Verifica a tua ligação à internet e tenta outra vez.';

export class ApiError extends Error {
  readonly status: number;
  readonly errors: unknown;

  constructor(status: number, message: string, errors: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }

  // Código do motivo (ex.: "campaign_full"), quando a API o envia.
  get code(): string | null {
    const code = (this.errors as { code?: unknown } | null)?.code;
    return Array.isArray(code) && typeof code[0] === 'string' ? code[0] : null;
  }
}

// --- Token de acesso (JWT) guardado de forma segura no dispositivo ---

let accessToken: string | null = null;
let onSessionExpired: (() => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpired = handler;
}

export async function loadStoredToken(): Promise<string | null> {
  try {
    accessToken =
      Platform.OS === 'web' ? localStorage.getItem(TOKEN_KEY) : await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    accessToken = null;
  }
  return accessToken;
}

export async function setToken(token: string | null) {
  accessToken = token;
  try {
    if (Platform.OS === 'web') {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } else if (token) {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
  } catch {
    // Falha de armazenamento não impede a sessão em memória.
  }
}

// --- Pedidos HTTP ---

type RequestOptions = {
  method?: string;
  body?: unknown;
  auth?: boolean;
};

// Sem resposta neste tempo, o pedido é cancelado. Sem limite, um servidor inacessível (ex.: firewall
// que ignora a ligação) deixa o ecrã a carregar até o sistema desistir, o que pode levar mais de um minuto.
const REQUEST_TIMEOUT_MS = 10_000;
// Uma fotografia com pouca rede na praia demora muito mais do que os outros pedidos.
const UPLOAD_TIMEOUT_MS = 60_000;

async function rawFetch(path: string, options: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const isForm = options.body instanceof FormData;
  // Num formulário com ficheiros é o próprio fetch que escreve o cabeçalho.
  if (options.body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  if (options.auth !== false && accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), isForm ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: isForm ? (options.body as FormData) : options.body !== undefined ? JSON.stringify(options.body) : undefined,
      // O refresh token da API vem num cookie httpOnly; o cookie jar nativo trata dele.
      credentials: 'include',
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, NETWORK_ERROR_MESSAGE);
  } finally {
    clearTimeout(timer);
  }
}

// Renovar o JWT via PATCH /sessions/current (cookie refresh_token).
// Devolve false só quando a API recusa a renovação (a sessão terminou mesmo). Falhas temporárias
// (sem rede, limite de pedidos, erro do servidor) são lançadas, para não apagar uma sessão válida.
async function requestNewToken(): Promise<boolean> {
  const res = await rawFetch('/sessions/current', { method: 'PATCH', auth: false });
  if (res.status === 429 || res.status >= 500) {
    throw new ApiError(res.status, 'Não foi possível renovar a sessão. Tenta outra vez.');
  }
  if (!res.ok) return false;
  const body = (await parseBody(res)) as { token?: unknown } | null;
  if (typeof body?.token !== 'string' || body.token.length === 0) return false;
  await setToken(body.token);
  return true;
}

// A API troca o refresh token a cada renovação: pedidos em paralelo têm de partilhar a mesma,
// senão o segundo usaria um cookie já revogado e terminava a sessão.
let pendingRefresh: Promise<boolean> | null = null;

function tryRefreshToken(): Promise<boolean> {
  pendingRefresh ??= requestNewToken().finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

async function parseBody(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// Erros de validação: { campo: ["mensagem"] } ou ["mensagem"]; usamos a primeira mensagem útil.
function firstFieldError(errors: unknown): string | null {
  if (!errors || typeof errors !== 'object') return null;
  for (const [key, value] of Object.entries(errors as Record<string, unknown>)) {
    if (key === 'code') continue;
    const first = Array.isArray(value) ? value[0] : value;
    if (typeof first === 'string' && first.length > 0) return first;
  }
  return null;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let res = await rawFetch(path, options);

  const isSessionPath = path.startsWith('/sessions');
  if (res.status === 401 && options.auth !== false && !isSessionPath && accessToken) {
    if (await tryRefreshToken()) {
      res = await rawFetch(path, options);
    } else {
      await setToken(null);
      onSessionExpired?.();
    }
  }

  if (res.status === 204) return null as T;
  const body = await parseBody(res);

  if (!res.ok) {
    const record = (body ?? {}) as { message?: unknown; msg?: unknown; errors?: unknown };
    const message =
      firstFieldError(record.errors) ??
      (typeof record.message === 'string' && record.message.length > 0
        ? record.message
        : typeof record.msg === 'string'
          ? record.msg
          : `Erro ${res.status}`);
    throw new ApiError(res.status, message, record.errors ?? null);
  }
  return body as T;
}

// Remover o objeto `links` (HATEOAS) dos recursos devolvidos pela API.
export function unwrap<T>(body: unknown): T {
  if (!body || typeof body !== 'object') return body as T;
  const { links: _links, ...rest } = body as Record<string, unknown>;
  return rest as T;
}

export function unwrapList<T>(body: unknown): Paginated<T> {
  const record = (body ?? {}) as { data?: unknown[]; page?: number; pageSize?: number; total?: number };
  const items = Array.isArray(record.data) ? record.data.map((row) => unwrap<T>(row)) : [];
  return {
    items,
    page: record.page ?? 1,
    pageSize: record.pageSize ?? items.length,
    total: record.total ?? items.length,
  };
}

export function query(params: Record<string, string | number | string[] | undefined | null>): string {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value == null || value === '') continue;
    if (Array.isArray(value)) value.forEach((v) => q.append(key, v));
    else q.set(key, String(value));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}
