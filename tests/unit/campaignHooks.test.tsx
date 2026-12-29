import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Linking } from 'react-native';
import { keys } from '@/api/queries';
import type { Profile } from '@/api/types';
import { useAskLocation } from '@/hooks/useAskLocation';
import { DONE_MS } from '@/hooks/useDone';
import { useEnrollments } from '@/hooks/useEnrollments';
import { useFinishCampaign } from '@/hooks/useFinishCampaign';
import { usePendingWeights } from '@/hooks/usePendingWeights';
import { addPending, listPending } from '@/lib/offlineStore';
import { campaign, campaignBody, listItem, pendingItem, profile } from './helpers/data';
import { list, offline, startServer } from './helpers/server';
import { emptyDatabase } from './helpers/sqlite';
import { freezeTime } from './helpers/time';

const mockTray = { ask: jest.fn(), error: jest.fn() };
let mockProfile: Profile | null;

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.teste' }));
jest.mock('@/components/Tray', () => ({ useTray: () => mockTray }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ profile: mockProfile }) }));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));
jest.mock('expo-sqlite', () => jest.requireActual('./helpers/sqlite'));
jest.mock('expo-haptics', () => ({ notificationAsync: jest.fn(async () => {}), NotificationFeedbackType: { Success: 'success' } }));
jest.mock('expo-location', () => ({ requestForegroundPermissionsAsync: jest.fn() }));
jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), navigate: jest.fn() },
  useNavigation: () => ({ isFocused: () => true }),
}));

let client: QueryClient;
let server: ReturnType<typeof startServer>;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

beforeEach(async () => {
  freezeTime(new Date(2027, 2, 20, 10));
  mockProfile = profile();
  mockTray.ask.mockReset();
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, networkMode: 'always' }, mutations: { gcTime: Infinity, networkMode: 'always' } } });
  server = startServer();
  await listPending('u1');
  emptyDatabase();
});
afterEach(() => {
  client.clear();
  jest.useRealTimers();
});

describe('usePendingWeights', () => {
  it('soma os que esperam nesta campanha; os recusados aparecem mas não contam', async () => {
    await addPending(pendingItem({ id: 'a', actualWeightKg: 2.5 }));
    await addPending(pendingItem({ id: 'b', actualWeightKg: 0.25 }));
    await addPending(pendingItem({ id: 'recusado', actualWeightKg: 10, error: 'Dados inválidos.' }));
    await addPending(pendingItem({ id: 'outra-campanha', campaignId: 'c2', actualWeightKg: 50 }));
    await addPending(pendingItem({ id: 'outra-conta', userId: 'u2', actualWeightKg: 50 }));
    const { result } = await renderHook(() => usePendingWeights('c1'), { wrapper });
    await waitFor(() => expect(result.current.items.map((i) => i.id)).toEqual(['a', 'b', 'recusado']));
    expect(result.current.waiting.map((i) => i.id)).toEqual(['a', 'b']);
    expect(result.current.kg).toBeCloseTo(2.75);
  });

  it('sem pesos guardados, o total é zero', async () => {
    const { result } = await renderHook(() => usePendingWeights('c1'), { wrapper });
    expect(result.current).toEqual({ items: [], waiting: [], kg: 0 });
  });
});

describe('useFinishCampaign', () => {
  const setup = async (impactKg: number, pendingKg = 0) => (await renderHook(() => useFinishCampaign(campaign({ impactKg }), pendingKg), { wrapper })).result;
  type Ask = { title: string; run?: () => Promise<unknown>; other?: { onPress: () => void } };
  const asked = () => mockTray.ask.mock.calls[0][0] as Ask;

  it('com pesos, confirma, termina a limpeza e abre o resumo', async () => {
    mockTray.ask.mockImplementation(async ({ run }: Ask) => {
      await run?.();
      return true;
    });
    const result = await setup(84);
    await act(() => result.current.ask());
    expect(asked().title).toBe('Terminar a limpeza?');
    expect(server.requests[0]).toMatchObject({ method: 'PATCH', path: '/campaigns/c1', body: { status: 'concluida', title: 'Limpeza de março' } });
    expect(router.replace).toHaveBeenCalledWith('/campaign/c1/summary');
  });

  it('se a pessoa desistir, nada muda', async () => {
    mockTray.ask.mockResolvedValue(false);
    const result = await setup(84);
    await act(() => result.current.ask());
    expect(server.requests).toHaveLength(0);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('os pesos ainda por enviar também contam', async () => {
    mockTray.ask.mockResolvedValue(false);
    const result = await setup(0, 2.5);
    await act(() => result.current.ask());
    expect(asked().title).toBe('Terminar a limpeza?');
  });

  it('sem pesos, avisa e leva a registá-los sem terminar', async () => {
    mockTray.ask.mockResolvedValue(true);
    const result = await setup(0);
    await act(() => result.current.ask());
    expect(asked().title).toBe('Terminar sem registar resíduos?');
    expect(router.navigate).toHaveBeenCalledWith('/campaign/c1/collect');
    expect(server.requests).toHaveLength(0);
  });

  it('"Terminar mesmo assim" termina, confirma no botão e depois abre o resumo', async () => {
    mockTray.ask.mockResolvedValue(false);
    const result = await setup(0);
    await act(() => result.current.ask());
    await act(async () => asked().other?.onPress());
    await waitFor(() => expect(result.current.done).toBe('Limpeza terminada'));
    expect(router.replace).not.toHaveBeenCalled();
    await act(async () => void (await jest.advanceTimersByTimeAsync(DONE_MS)));
    expect(router.replace).toHaveBeenCalledWith('/campaign/c1/summary');
  });

  it('sem rede, mostra o erro e fica no mesmo ecrã', async () => {
    mockTray.ask.mockResolvedValue(false);
    server.respond(offline);
    const result = await setup(0);
    await act(() => result.current.ask());
    await act(async () => asked().other?.onPress());
    await waitFor(() => expect(mockTray.error).toHaveBeenCalledWith(expect.objectContaining({ status: 0 })));
    expect(result.current.done).toBeNull();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('useEnrollments', () => {
  it('traz as próximas e as que acabaram há 3 dias ou menos, por ordem de data', async () => {
    const on = (id: string, day: string, statusKey = listItem().statusKey) => listItem({ id, startDate: day, endDate: day, statusKey });
    const items = [
      on('proxima', '02/04/2027'),
      on('ha-3-dias', '17/03/2027', 'concluida'),
      on('ha-4-dias', '16/03/2027', 'concluida'),
      on('hoje', '20/03/2027'),
      on('cancelada', '21/03/2027', 'cancelada'),
    ];
    server.respond(({ path }) => (path.startsWith('/campaigns?') ? list(items) : { status: 200, body: campaignBody({ id: path.split('/')[2] }) }));
    const { result } = await renderHook(() => useEnrollments(), { wrapper });
    await waitFor(() => expect(result.current.details.map((c) => c.id)).toEqual(['ha-3-dias', 'hoje', 'proxima']));
    expect(result.current.ready).toBe(true);
    expect(result.current.cancelled.map((c) => c.id)).toEqual(['cancelada']);
    expect(result.current.all).toHaveLength(5);
    expect(client.getQueryData(keys.campaign('ha-4-dias'))).toBeUndefined();
  });

  it('um visitante não faz pedidos', async () => {
    mockProfile = null;
    const { result } = await renderHook(() => useEnrollments(), { wrapper });
    expect(result.current.details).toEqual([]);
    expect(server.requests).toHaveLength(0);
  });
});

describe('useAskLocation', () => {
  const answer = (granted: boolean, canAskAgain: boolean) =>
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({ granted, canAskAgain } as Location.LocationPermissionResponse);
  let openSettings: jest.SpyInstance;

  beforeEach(() => {
    openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  });
  afterEach(() => openSettings.mockRestore());

  const ask = async () => {
    const { result } = await renderHook(() => useAskLocation());
    return result.current('Podes procurar pelo nome.');
  };

  it('com autorização, não mostra mais nada', async () => {
    answer(true, true);
    await expect(ask()).resolves.toBe(true);
    expect(mockTray.ask).not.toHaveBeenCalled();
  });

  it('recusada, explica a alternativa sem abrir as definições', async () => {
    answer(false, true);
    mockTray.ask.mockResolvedValue(true);
    await expect(ask()).resolves.toBe(false);
    expect(mockTray.ask).toHaveBeenCalledWith(expect.objectContaining({ message: 'Podes procurar pelo nome.' }));
    expect(openSettings).not.toHaveBeenCalled();
  });

  it('recusada de vez, leva às definições só se a pessoa quiser', async () => {
    answer(false, false);
    mockTray.ask.mockResolvedValue(false);
    await ask();
    expect(openSettings).not.toHaveBeenCalled();
    mockTray.ask.mockResolvedValue(true);
    await ask();
    expect(openSettings).toHaveBeenCalledTimes(1);
  });
});
