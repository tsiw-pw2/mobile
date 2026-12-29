import * as SecureStore from 'expo-secure-store';
import { api, ApiError, loadStoredToken, NETWORK_ERROR_MESSAGE, query, setSessionExpiredHandler, setToken, unwrap, unwrapList } from '@/api/client';
import { offline, startServer } from './helpers/server';
import { freezeTime } from './helpers/time';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.teste' }));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));

const secure = jest.mocked(SecureStore);
const expired = jest.fn();
let server: ReturnType<typeof startServer>;

beforeEach(async () => {
  secure.setItemAsync.mockResolvedValue();
  secure.deleteItemAsync.mockResolvedValue();
  await setToken(null);
  setSessionExpiredHandler(expired);
  server = startServer();
});

const failure = (promise: Promise<unknown>): Promise<ApiError> =>
  promise.then(
    () => {
      throw new Error('O pedido devia ter falhado');
    },
    (e) => e,
  );

describe('pedidos', () => {
  it('envia JSON com a sessão aberta', async () => {
    await setToken('t1');
    server.respond(() => ({ status: 200, body: { ok: true } }));
    await expect(api('/beaches', { method: 'POST', body: { name: 'Praia' } })).resolves.toEqual({ ok: true });
    expect(server.requests[0]).toMatchObject({
      method: 'POST',
      path: '/beaches',
      body: { name: 'Praia' },
      headers: { Authorization: 'Bearer t1', 'Content-Type': 'application/json' },
    });
  });

  it('não envia a sessão nos pedidos públicos, nem quando não há', async () => {
    await api('/campaigns');
    await setToken('t1');
    await api('/campaigns/public-map', { auth: false });
    for (const { headers } of server.requests) expect(headers).not.toHaveProperty('Authorization');
  });

  it('num envio de fotografia deixa o fetch escrever o cabeçalho', async () => {
    const form = new FormData();
    await api('/users/me/avatar', { method: 'PATCH', body: form });
    expect(server.requests[0].headers).not.toHaveProperty('Content-Type');
    expect(server.requests[0].body).toBe(form);
  });

  it('uma resposta sem conteúdo ou que não é JSON dá null', async () => {
    await expect(api('/a')).resolves.toBeNull();
    server.respond(() => ({ status: 200, body: '<html>' }));
    await expect(api('/b')).resolves.toBeNull();
  });
});

describe('erros', () => {
  it('sem rede, explica em português e tem estado 0', async () => {
    server.respond(offline);
    expect(await failure(api('/a'))).toMatchObject({ status: 0, message: NETWORK_ERROR_MESSAGE });
  });

  it('desiste ao fim de 10 segundos sem resposta', async () => {
    freezeTime('2027-03-20T10:00:00Z');
    try {
      server.respond(({ signal }) => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('Aborted')))));
      const settled = jest.fn();
      const result = failure(api('/a')).finally(settled);
      await jest.advanceTimersByTimeAsync(9_999);
      expect(settled).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(1);
      expect(await result).toMatchObject({ status: 0, message: NETWORK_ERROR_MESSAGE });
    } finally {
      jest.useRealTimers();
    }
  });

  it.each([
    ['o erro do campo, antes do geral', { message: 'Validation failed', errors: { email: ['Invalid email'] } }, 'Invalid email'],
    ['uma lista de erros', { message: 'Validation failed', errors: ['Invalid request'] }, 'Invalid request'],
    ['a mensagem geral, quando só há um código', { message: 'Sem vagas.', errors: { code: ['campaign_full'] } }, 'Sem vagas.'],
    ['o formato antigo', { msg: 'Forbidden' }, 'Forbidden'],
    ['o número do erro, se não houver texto', undefined, 'Erro 400'],
  ])('usa %s', async (_name, body, message) => {
    server.respond(() => ({ status: 400, body }));
    expect(await failure(api('/a'))).toMatchObject({ status: 400, message });
  });

  it('dá acesso ao código do motivo', async () => {
    server.respond(() => ({ status: 409, body: { message: 'Sem vagas.', errors: { code: ['campaign_full'] } } }));
    expect((await failure(api('/a'))).code).toBe('campaign_full');
    expect(new ApiError(400, 'x', { email: ['Invalid email'] }).code).toBeNull();
    expect(new ApiError(400, 'x').code).toBeNull();
  });
});

describe('renovar a sessão', () => {
  const refreshes = () => server.requests.filter((r) => r.path === '/sessions/current');

  // Só o token "novo" é aceite.
  const acceptNew = (refresh: () => { status: number; body?: unknown } | Promise<never>) =>
    server.respond((request) => {
      if (request.path === '/sessions/current') return refresh();
      return request.headers.Authorization === 'Bearer novo' ? { status: 200, body: { path: request.path } } : { status: 401, body: { message: 'Token invalid or expired' } };
    });

  beforeEach(() => setToken('velho'));

  it('renova e repete o pedido, com os mesmos dados, sem a pessoa dar por isso', async () => {
    acceptNew(() => ({ status: 200, body: { token: 'novo' } }));
    await expect(api('/campaigns/c1/registrations', { method: 'POST', body: { a: 1 } })).resolves.toEqual({ path: '/campaigns/c1/registrations' });
    expect(server.requests.map((r) => [r.method, r.path])).toEqual([
      ['POST', '/campaigns/c1/registrations'],
      ['PATCH', '/sessions/current'],
      ['POST', '/campaigns/c1/registrations'],
    ]);
    expect(server.requests[2].body).toEqual({ a: 1 });
    expect(secure.setItemAsync).toHaveBeenLastCalledWith(expect.any(String), 'novo');
    expect(expired).not.toHaveBeenCalled();
  });

  it('pedidos ao mesmo tempo partilham uma só renovação', async () => {
    acceptNew(() => ({ status: 200, body: { token: 'novo' } }));
    await expect(Promise.all([api('/a'), api('/b'), api('/c')])).resolves.toHaveLength(3);
    expect(refreshes()).toHaveLength(1);
  });

  it('se a API recusar a renovação, termina a sessão e apaga o token', async () => {
    acceptNew(() => ({ status: 401 }));
    expect(await failure(api('/a'))).toMatchObject({ status: 401 });
    expect(expired).toHaveBeenCalledTimes(1);
    expect(secure.deleteItemAsync).toHaveBeenCalled();
    await failure(api('/b'));
    expect(server.requests.at(-1)?.headers).not.toHaveProperty('Authorization');
  });

  it.each([
    ['sem rede', offline, 0],
    ['com a API em baixo', () => ({ status: 503 }), 503],
    ['com demasiados pedidos', () => ({ status: 429 }), 429],
  ])('%s, a sessão não se perde', async (_name, refresh, status) => {
    acceptNew(refresh);
    expect(await failure(api('/a'))).toMatchObject({ status });
    expect(expired).not.toHaveBeenCalled();
    acceptNew(() => ({ status: 200, body: { token: 'novo' } }));
    await expect(api('/a')).resolves.toEqual({ path: '/a' });
  });

  it('uma palavra-passe errada no login não tenta renovar', async () => {
    server.respond(() => ({ status: 401, body: { message: 'Invalid credentials' } }));
    expect(await failure(api('/sessions', { method: 'POST', auth: false }))).toMatchObject({ message: 'Invalid credentials' });
    expect(server.requests).toHaveLength(1);
    expect(expired).not.toHaveBeenCalled();
  });
});

describe('token guardado', () => {
  it('é lido ao abrir a app e usado nos pedidos', async () => {
    secure.getItemAsync.mockResolvedValue('guardado');
    await expect(loadStoredToken()).resolves.toBe('guardado');
    await api('/a');
    expect(server.requests[0].headers.Authorization).toBe('Bearer guardado');
  });

  it('se o telemóvel não o deixar ler, segue-se sem sessão', async () => {
    secure.getItemAsync.mockRejectedValue(new Error('bloqueado'));
    await expect(loadStoredToken()).resolves.toBeNull();
  });

  it('se não o conseguir guardar, a sessão continua em memória', async () => {
    secure.setItemAsync.mockRejectedValue(new Error('cheio'));
    await setToken('t1');
    await api('/a');
    expect(server.requests[0].headers.Authorization).toBe('Bearer t1');
  });
});

describe('endereços e listas', () => {
  it('query ignora o que está vazio, repete listas e trata acentos', () => {
    expect(query({ q: '', district: undefined, beach: null })).toBe('');
    expect(new URLSearchParams(query({ q: 'São João & Foz', status: ['planeada', 'concluida'], page: 0 })).getAll('status')).toEqual(['planeada', 'concluida']);
    expect(new URLSearchParams(query({ q: 'São João & Foz', page: 0 })).get('q')).toBe('São João & Foz');
    expect(query({ page: 0 })).toBe('?page=0');
  });

  it('tira os links dos recursos', () => {
    expect(unwrap({ id: '1', links: { self: {} } })).toEqual({ id: '1' });
    expect(unwrapList({ data: [{ id: '1', links: {} }], page: 2, pageSize: 20, total: 21 })).toEqual({ items: [{ id: '1' }], page: 2, pageSize: 20, total: 21 });
  });

  it('uma lista sem dados fica vazia', () => {
    expect(unwrapList(null)).toEqual({ items: [], page: 1, pageSize: 0, total: 0 });
  });
});
