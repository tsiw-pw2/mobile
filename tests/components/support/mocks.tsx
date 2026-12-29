// Substitutos do que só existe no telemóvel. Importar este ficheiro antes de qualquer componente.
import type { ElementType, ReactNode } from 'react';
import 'react-native-reanimated';

type MockProps = { children?: ReactNode; bottomOffset?: number; offset?: unknown; entering?: unknown; exiting?: unknown; layout?: unknown };

// O substituto que vem com o Reanimated não arranca nesta versão (procura o módulo nativo). Aqui as animações acabam logo.
jest.mock('react-native-reanimated', () => {
  const { useState } = jest.requireActual<typeof import('react')>('react');
  const { ScrollView, View } = jest.requireActual<typeof import('react-native')>('react-native');
  // Animações de entrada e saída: aceitam qualquer configuração e não fazem nada.
  const preset: object = new Proxy({}, { get: () => () => preset });
  const animated = (Component: ElementType) => {
    const Animated = ({ entering: _entering, exiting: _exiting, layout: _layout, ...props }: MockProps) => <Component {...props} />;
    return Animated;
  };
  const curve = () => (t: number) => t;
  const useSharedValue = <T,>(initial: T) =>
    useState(() => {
      const shared = { value: initial, get: () => shared.value, set: (next: T) => void (shared.value = next) };
      return shared;
    })[0];
  return {
    __esModule: true,
    default: { View: animated(View), ScrollView: animated(ScrollView), createAnimatedComponent: animated },
    LayoutAnimationConfig: ({ children }: MockProps) => children,
    Easing: { in: curve, out: curve, inOut: curve, bezier: curve, linear: curve(), quad: curve(), cubic: curve() },
    useSharedValue,
    useAnimatedStyle: (style: () => object) => style(),
    withTiming: <T,>(to: T) => to,
    withSpring: <T,>(to: T) => to,
    interpolate: () => 0,
    ...Object.fromEntries(['FadeIn', 'FadeOut', 'ZoomIn', 'SlideInDown', 'SlideOutDown'].map((name) => [name, preset])),
  };
});

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);

jest.mock('react-native-keyboard-controller', () => {
  const { ScrollView, View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    KeyboardAwareScrollView: ({ bottomOffset: _bottomOffset, ...props }: MockProps) => <ScrollView {...props} />,
    KeyboardStickyView: ({ offset: _offset, ...props }: MockProps) => <View {...props} />,
    KeyboardController: { dismiss: jest.fn() },
  };
});

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(async () => {}),
  selectionAsync: jest.fn(async () => {}),
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));

jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(async () => null), setItemAsync: jest.fn(async () => {}), deleteItemAsync: jest.fn(async () => {}) }));

// Memória do telemóvel: os testes escrevem e leem com `stored`.
jest.mock('expo-sqlite/kv-store', () => {
  const values = new Map<string, string>();
  return {
    __esModule: true,
    default: { values, getItem: async (key: string) => values.get(key) ?? null, setItem: async (key: string, value: string) => void values.set(key, value) },
  };
});

jest.mock('@/lib/offlineStore', () => ({ listPending: jest.fn(async () => []), removePending: jest.fn(async () => {}) }));

jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { addEventListener: jest.fn(() => () => {}) },
  useNetInfo: jest.fn(() => ({ isConnected: true })),
}));

jest.mock('react-native-maps', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: (props: MockProps) => <View testID="mapa" {...props} />,
    Marker: (props: MockProps) => <View testID="marcador" {...props} />,
  };
});

// As rodas do sistema: o teste diz a data com o evento `valueChange`.
jest.mock('@react-native-community/datetimepicker', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: (props: MockProps) => <View testID="seletor" {...props} />,
    DateTimePickerAndroid: { open: jest.fn() },
  };
});

// Com o computador ocupado, os primeiros testes de cada ficheiro podem passar dos 5 segundos.
jest.setTimeout(30_000);

// Toda a API: cada teste diz o que responde. Um pedido por preparar falha em vez de ir à rede.
jest.mock('@/api/services');
global.fetch = jest.fn(async () => {
  throw new Error('Os testes não usam a rede');
});

// Quem tem sessão iniciada: ver `signInAs` em render.tsx.
jest.mock('@/context/AuthContext', () => {
  const session = { profile: null };
  return { __esModule: true, session, useAuth: () => session };
});
