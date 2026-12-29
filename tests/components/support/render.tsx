import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import type { Profile } from '@/api/types';
import { TrayProvider } from '@/components/Tray';

// Quarta-feira, 10 de março de 2027, às 10:00. Nenhum teste depende do dia em que corre.
export const NOW = new Date(2027, 2, 10, 10, 0);
export const TODAY = '2027-03-10';
export const TOMORROW = '2027-03-11';

export const freezeClock = () => jest.useFakeTimers({ now: NOW });

// Deixa passar tempo (animações, esperas e pedidos).
export const wait = (ms = 0) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

export function signInAs(profile: Profile | null) {
  jest.requireMock<{ session: { profile: Profile | null } }>('@/context/AuthContext').session.profile = profile;
}

// Memória do telemóvel, igual à que a app lê ao arrancar.
const memory = () => jest.requireMock<{ default: { values: Map<string, string> } }>('expo-sqlite/kv-store').default.values;
export const stored = {
  clear: () => memory().clear(),
  set: (key: string, value: unknown) => void memory().set(key, JSON.stringify(value)),
  get: (key: string): unknown => JSON.parse(memory().get(key) ?? 'null'),
};

// Um componente dentro do que a app tem à volta: pedidos e painel de perguntas.
export async function renderApp(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrap = (element: ReactElement) => (
    <QueryClientProvider client={client}>
      <TrayProvider>{element}</TrayProvider>
    </QueryClientProvider>
  );
  const view = await render(wrap(ui));
  return { ...view, client, rerender: (element: ReactElement) => view.rerender(wrap(element)) };
}
