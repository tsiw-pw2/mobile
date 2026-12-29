import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { clearAccountData, keys, preparePresence, useBeaches, useDeleteCampaign } from '@/api/queries';
import { campaignBody, listItem } from './helpers/data';
import { list, offline, startServer } from './helpers/server';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.teste' }));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));
jest.mock('expo-sqlite', () => jest.requireActual('./helpers/sqlite'));

let client: QueryClient;
let server: ReturnType<typeof startServer>;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

beforeEach(() => {
  onlineManager.setOnline(true);
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  server = startServer();
});
afterEach(() => client.clear());

describe('listas paginadas', () => {
  const beach = (id: string) => ({ id, name: `Praia ${id}`, municipality: 'Faro', district: 'faro', latitude: '37', longitude: '-8' });

  it('junta as páginas, não repete praias e sabe quando acabou', async () => {
    // Entrou uma praia nova entre os dois pedidos: a "b" aparece no fim da primeira página e no início da segunda.
    server.respond(({ path }) =>
      path.includes('page=1&') ? list([beach('a'), beach('b')], { page: 1, pageSize: 2, total: 3 }) : list([beach('b'), beach('c')], { page: 2, pageSize: 2, total: 4 }),
    );
    const { result } = await renderHook(() => useBeaches(), { wrapper });
    await waitFor(() => expect(result.current.data?.items).toHaveLength(2));
    expect(result.current.hasNextPage).toBe(true);
    await act(async () => void (await result.current.fetchNextPage()));
    await waitFor(() => expect(result.current.data?.items.map((b) => b.id)).toEqual(['a', 'b', 'c']));
    expect(result.current.data?.total).toBe(4);
    expect(result.current.hasNextPage).toBe(false);
  });
});

describe('clearAccountData', () => {
  it('ao sair, apaga o que é da conta e deixa o mapa público', () => {
    const personal = [keys.participating, keys.campaign('c1'), keys.dashboard, [...keys.admin, 'users'], [...keys.pending, 'u1'], keys.organizerRequest, [...keys.campaigns, 'impact', 'all']];
    for (const key of [...personal, keys.publicMap]) client.setQueryData(key, { dados: true });
    clearAccountData(client);
    for (const key of personal) expect(client.getQueryData(key)).toBeUndefined();
    expect(client.getQueryData(keys.publicMap)).toEqual({ dados: true });
  });
});

describe('preparePresence', () => {
  it('guarda o bilhete das 5 inscrições mais próximas, sem as canceladas', async () => {
    const items = Array.from({ length: 7 }, (_, i) => listItem({ id: `c${i + 1}`, startDate: `0${i + 1}/03/2099`, endDate: `0${i + 1}/03/2099` }));
    items[0].statusKey = 'cancelada';
    server.respond(({ path }) => (path.startsWith('/campaigns?') ? list(items) : { status: 200, body: campaignBody({ id: path.split('/')[2] }) }));
    await preparePresence(client);
    const ready = items.map((c) => c.id).filter((id) => client.getQueryData(keys.campaign(id)));
    expect(ready).toEqual(['c2', 'c3', 'c4', 'c5', 'c6']);
  });

  it('sem rede não falha e mantém os bilhetes que já lá estavam', async () => {
    client.setQueryData(keys.campaign('c1'), { id: 'c1' });
    server.respond(offline);
    await expect(preparePresence(client)).resolves.toBeUndefined();
    expect(client.getQueryData(keys.campaign('c1'))).toEqual({ id: 'c1' });
  });
});

it('ao eliminar uma campanha, não volta a pedir o detalhe que já não existe', async () => {
  client.setQueryData(keys.campaign('c1'), { id: 'c1' });
  client.setQueryData(keys.campaign('c2'), { id: 'c2' });
  const { result } = await renderHook(() => useDeleteCampaign(), { wrapper });
  await act(async () => void (await result.current.mutateAsync('c1')));
  expect(server.requests[0]).toMatchObject({ method: 'DELETE', path: '/campaigns/c1' });
  expect(client.getQueryState(keys.campaign('c1'))?.isInvalidated).toBe(false);
  expect(client.getQueryState(keys.campaign('c2'))?.isInvalidated).toBe(true);
});
