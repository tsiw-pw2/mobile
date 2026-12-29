// Servidor a fingir: substitui o fetch e guarda os pedidos feitos.

export type Sent = { method: string; path: string; headers: Record<string, string>; body: unknown; signal: AbortSignal };
type Reply = { status: number; body?: unknown };
type Handler = (request: Sent) => Reply | Promise<Reply>;

export const API = 'http://api.teste';

export const offline = () => Promise.reject(new TypeError('Network request failed'));

export function startServer(initial: Handler = () => ({ status: 204 })) {
  let handler = initial;
  const requests: Sent[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    if (!url.startsWith(API)) throw new Error(`Pedido inesperado: ${url}`);
    const request: Sent = {
      method: init.method ?? 'GET',
      path: url.slice(API.length),
      headers: init.headers as Record<string, string>,
      body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body,
      signal: init.signal as AbortSignal,
    };
    requests.push(request);
    const { status, body } = await handler(request);
    const text = body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body);
    return { status, ok: status >= 200 && status < 300, text: async () => text };
  }) as unknown as typeof fetch;
  return {
    requests,
    respond(next: Handler) {
      handler = next;
    },
  };
}

export const list = (data: unknown[], extra: { page?: number; pageSize?: number; total?: number } = {}) => ({
  status: 200,
  body: { data, page: 1, pageSize: 20, total: data.length, ...extra },
});
