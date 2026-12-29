import { ApiError } from '@/api/client';
import { keys } from '@/api/queries';
import { queryClient } from '@/api/queryClient';
import { forgetSnapshot, restoreSnapshot, startSnapshot } from '@/api/snapshot';
import { readSnapshot, writeSnapshot } from '@/lib/offlineStore';
import { campaign, profile } from './helpers/data';
import { offline, startServer } from './helpers/server';
import { freezeTime } from './helpers/time';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.teste' }));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));
jest.mock('expo-sqlite', () => jest.requireActual('./helpers/sqlite'));
jest.mock('@react-native-community/netinfo', () => ({ __esModule: true, default: { addEventListener: jest.fn(() => () => {}) } }));

const DAY = 24 * 60 * 60 * 1000;
const settle = () => jest.advanceTimersByTimeAsync(1500);

// Fechar a app e abri-la: a memória perde-se, a base de dados não.
async function reopen() {
  queryClient.clear();
  await restoreSnapshot();
}

beforeEach(async () => {
  freezeTime('2027-03-20T10:00:00Z');
  startServer(offline);
  await forgetSnapshot();
  queryClient.clear();
});
afterEach(async () => {
  await forgetSnapshot();
  queryClient.clear();
  jest.useRealTimers();
});

describe('cópia para abrir a app sem rede', () => {
  it('guarda o perfil, as inscrições, as campanhas abertas e os resíduos', async () => {
    startSnapshot();
    const kept = [keys.profile, keys.wasteItems, keys.participating, keys.campaign('c1')];
    queryClient.setQueryData(keys.profile, profile());
    queryClient.setQueryData(keys.wasteItems, { items: ['w1'] });
    queryClient.setQueryData(keys.participating, { items: ['c1'] });
    queryClient.setQueryData(keys.campaign('c1'), campaign());
    await settle();
    await reopen();
    for (const key of kept) expect(queryClient.getQueryData(key)).toBeDefined();
    expect(queryClient.getQueryData(keys.profile)).toEqual(profile());
    expect(queryClient.getQueryData(keys.campaign('c1'))).toEqual(campaign());
  });

  it('não guarda comentários, inscritos nem dados de administração', async () => {
    startSnapshot();
    const skipped = [[...keys.campaign('c1'), 'comments'], [...keys.campaign('c1'), 'registrations'], [...keys.admin, 'users'], keys.dashboard, keys.publicMap];
    queryClient.setQueryData(keys.profile, profile());
    for (const key of skipped) queryClient.setQueryData(key, { items: [] });
    await settle();
    await reopen();
    expect(queryClient.getQueryData(keys.profile)).toBeDefined();
    for (const key of skipped) expect(queryClient.getQueryData(key)).toBeUndefined();
  });

  it('deixa de fora campanhas vistas há mais de 7 dias', async () => {
    startSnapshot();
    queryClient.setQueryData(keys.campaign('antiga'), campaign({ id: 'antiga' }), { updatedAt: Date.now() - 7 * DAY - 1 });
    queryClient.setQueryData(keys.campaign('recente'), campaign({ id: 'recente' }), { updatedAt: Date.now() - 7 * DAY + 5000 });
    await settle();
    await reopen();
    expect(queryClient.getQueryData(keys.campaign('antiga'))).toBeUndefined();
    expect(queryClient.getQueryData(keys.campaign('recente'))).toBeDefined();
  });

  it('ao sair, apaga a cópia e cancela a que estava por gravar', async () => {
    startSnapshot();
    queryClient.setQueryData(keys.profile, profile());
    await settle();
    expect(await readSnapshot()).not.toBeNull();
    queryClient.setQueryData(keys.profile, profile({ name: 'Outro nome' }));
    await forgetSnapshot();
    queryClient.setQueryData(keys.wasteItems, { items: [] });
    await settle();
    expect(await readSnapshot()).toBeNull();
  });

  it('uma cópia estragada não impede a app de abrir', async () => {
    await writeSnapshot('{estragada');
    await expect(restoreSnapshot()).resolves.toBeUndefined();
  });
});

describe('repetir pedidos', () => {
  const attempts = async (error: Error) => {
    const queryFn = jest.fn().mockRejectedValue(error);
    const result = queryClient.fetchQuery({ queryKey: ['teste', error.message], queryFn, retry: queryClient.getDefaultOptions().queries?.retry }).catch(() => {});
    await jest.advanceTimersByTimeAsync(10_000);
    await result;
    return queryFn.mock.calls.length;
  };

  it('repete uma vez sem rede ou com erro do servidor, e nunca quando a API recusa', async () => {
    expect(await attempts(new ApiError(0, 'sem rede'))).toBe(2);
    expect(await attempts(new ApiError(503, 'em baixo'))).toBe(2);
    expect(await attempts(new ApiError(404, 'não existe'))).toBe(1);
    expect(await attempts(new TypeError('erro nosso'))).toBe(1);
  });
});
