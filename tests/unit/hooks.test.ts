import { act, renderHook } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { AccessibilityInfo, AppState, PanResponder, Platform, type GestureResponderEvent, type PanResponderCallbacks, type PanResponderGestureState } from 'react-native';
import { Gyroscope } from 'expo-sensors';
import { useDebounced } from '@/hooks/useDebounced';
import { DONE_MS, useDone } from '@/hooks/useDone';
import { useDragToClose } from '@/hooks/useDragToClose';
import { usePanelEdge } from '@/hooks/usePanelEdge';
import { usePullToRefresh } from '@/hooks/useRefresh';
import { useStored } from '@/hooks/useStored';
import { useTwist } from '@/hooks/useTwist';
import { freezeTime } from './helpers/time';

const mockNavigation = { isFocused: jest.fn(() => true) };
const mockInsets = { top: 0, right: 0, bottom: 0, left: 0 };
const mockStorage = new Map<string, string>();

jest.mock('expo-router', () => ({ useNavigation: () => mockNavigation, useFocusEffect: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => mockInsets }));
jest.mock('expo-haptics', () => ({ notificationAsync: jest.fn(async () => {}), NotificationFeedbackType: { Success: 'success' } }));
jest.mock('expo-sensors', () => ({ Gyroscope: { isAvailableAsync: jest.fn(), setUpdateInterval: jest.fn(), addListener: jest.fn() } }));
// O Reanimated precisa da parte nativa. Basta o valor partilhado; as molas chegam logo ao fim.
jest.mock('react-native-reanimated', () => ({
  useSharedValue: (value: number) => ({ get: () => value, set: (next: number) => void (value = next) }),
  withSpring: (value: number) => value,
  Easing: { out: jest.fn(), in: jest.fn(), cubic: jest.fn(), quad: jest.fn() },
}));
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => mockStorage.get(key) ?? null,
    setItem: async (key: string, value: string) => void mockStorage.set(key, value),
  },
}));

const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
  freezeTime('2027-03-20T10:00:00Z');
  mockStorage.clear();
  mockNavigation.isFocused.mockReturnValue(true);
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('useDebounced', () => {
  it('só pesquisa depois de a pessoa parar de escrever', async () => {
    const { result, rerender } = await renderHook((text: string) => useDebounced(text), { initialProps: 'm' });
    expect(result.current).toBe('m');
    for (const text of ['ma', 'mat', 'mato']) {
      await rerender(text);
      await wait(300);
      expect(result.current).toBe('m');
    }
    await wait(50);
    expect(result.current).toBe('mato');
  });
});

describe('useDone', () => {
  beforeEach(() => jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {}));

  it('mostra a confirmação, avisa quem usa leitor de ecrã e só depois segue', async () => {
    const then = jest.fn();
    const { result } = await renderHook(() => useDone());
    expect(result.current.done).toBeNull();
    await act(async () => result.current.finish('Guardado', then));
    expect(result.current.done).toBe('Guardado');
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Guardado');
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    await wait(DONE_MS - 1);
    expect(then).not.toHaveBeenCalled();
    await wait(1);
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('se a pessoa sair antes, já não fecha nada', async () => {
    const then = jest.fn();
    const { result, unmount } = await renderHook(() => useDone());
    await act(async () => result.current.finish('Guardado', then));
    await unmount();
    await wait(DONE_MS * 2);
    expect(then).not.toHaveBeenCalled();
  });

  it('se outra página abriu por cima, não mexe nela e o botão volta ao normal', async () => {
    const then = jest.fn();
    const { result } = await renderHook(() => useDone());
    await act(async () => result.current.finish('Guardado', then));
    mockNavigation.isFocused.mockReturnValue(false);
    await wait(DONE_MS);
    expect(then).not.toHaveBeenCalled();
    expect(result.current.done).toBeNull();
  });

  it('reset cancela o que ia acontecer', async () => {
    const then = jest.fn();
    const { result } = await renderHook(() => useDone());
    await act(async () => result.current.finish('Guardado', then));
    await act(async () => result.current.reset());
    await wait(DONE_MS);
    expect(result.current.done).toBeNull();
    expect(then).not.toHaveBeenCalled();
  });
});

describe('useDragToClose', () => {
  const event = {} as GestureResponderEvent;
  const gesture = (dy: number, vy = 0, dx = 0) => ({ dx, dy, vy }) as PanResponderGestureState;

  // O PanResponder verdadeiro precisa de toques nativos; aqui recebemos os gestos já medidos.
  async function setup(enabled = true) {
    const created: PanResponderCallbacks[] = [];
    jest.spyOn(PanResponder, 'create').mockImplementation((callbacks) => {
      created.push(callbacks);
      return {} as ReturnType<typeof PanResponder.create>;
    });
    const close = jest.fn();
    const { result } = await renderHook(() => useDragToClose(close, enabled));
    const [top, content] = created.slice(-2);
    return { close, top, content, hook: result.current };
  }

  it('o painel acompanha o dedo para baixo, mas não sobe acima do sítio', async () => {
    const { top, hook } = await setup();
    top.onPanResponderMove?.(event, gesture(50));
    expect(hook.drag.get()).toBe(50);
    top.onPanResponderMove?.(event, gesture(-30));
    expect(hook.drag.get()).toBe(0);
  });

  it.each([
    ['arrastar mais de 80', 81, 0, true],
    ['arrastar só 80, devagar', 80, 0, false],
    ['um gesto curto e rápido', 30, 0.8, true],
    ['um toque rápido quase sem arrastar', 15, 2, false],
    ['puxar para cima com força', -100, -2, false],
  ])('%s: fecha = %s', async (_name, dy, vy, closes) => {
    const { close, top, hook } = await setup();
    top.onPanResponderMove?.(event, gesture(dy, vy));
    top.onPanResponderRelease?.(event, gesture(dy, vy));
    expect(close).toHaveBeenCalledTimes(closes ? 1 : 0);
    if (!closes) expect(hook.drag.get()).toBe(0);
  });

  it('se o sistema interromper o gesto, o painel volta ao sítio sem fechar', async () => {
    const { close, top, hook } = await setup();
    top.onPanResponderMove?.(event, gesture(200));
    top.onPanResponderTerminate?.(event, gesture(200));
    expect(hook.drag.get()).toBe(0);
    expect(close).not.toHaveBeenCalled();
  });

  it('só pega em gestos para baixo, e não em toques nem em gestos para o lado', async () => {
    const { top } = await setup();
    const starts = (g: PanResponderGestureState) => top.onMoveShouldSetPanResponder?.(event, g);
    expect(starts(gesture(10))).toBe(true);
    expect(starts(gesture(4))).toBe(false);
    expect(starts(gesture(10, 0, -20))).toBe(false);
    expect(starts(gesture(-20))).toBe(false);
  });

  it('no conteúdo, só fecha quando a lista está no início', async () => {
    const { top, content, hook } = await setup();
    const scrollTo = (y: number) => hook.scrollProps.onScroll({ nativeEvent: { contentOffset: { x: 0, y } } } as Parameters<typeof hook.scrollProps.onScroll>[0]);
    scrollTo(120);
    expect(content.onMoveShouldSetPanResponder?.(event, gesture(10))).toBe(false);
    expect(top.onMoveShouldSetPanResponder?.(event, gesture(10))).toBe(true);
    scrollTo(0);
    expect(content.onMoveShouldSetPanResponder?.(event, gesture(10))).toBe(true);
  });

  it('enquanto há uma ação a decorrer, não se pode fechar', async () => {
    const { close, top } = await setup(false);
    expect(top.onMoveShouldSetPanResponder?.(event, gesture(100))).toBe(false);
    top.onPanResponderRelease?.(event, gesture(200, 3));
    expect(close).not.toHaveBeenCalled();
  });
});

describe('useDragToClose, se o ecrã mudar a meio do arrasto', () => {
  it('o gesto continua e usa a ação e o estado mais recentes', async () => {
    const created: PanResponderCallbacks[] = [];
    jest.spyOn(PanResponder, 'create').mockImplementation((callbacks) => {
      created.push(callbacks);
      return { panHandlers: { onResponderMove: jest.fn() } } as unknown as ReturnType<typeof PanResponder.create>;
    });
    const [before, after] = [jest.fn(), jest.fn()];
    const { result, rerender } = await renderHook((p: { close: () => void; enabled: boolean }) => useDragToClose(p.close, p.enabled), {
      initialProps: { close: before, enabled: true },
    });
    const { handlers } = result.current;
    const release = () => created[0].onPanResponderRelease?.({} as GestureResponderEvent, { dx: 0, dy: 200, vy: 0 } as PanResponderGestureState);

    await rerender({ close: after, enabled: false });
    expect(result.current.handlers).toBe(handlers);
    release();
    expect(after).not.toHaveBeenCalled();

    await rerender({ close: after, enabled: true });
    release();
    expect(after).toHaveBeenCalledTimes(1);
    expect(before).not.toHaveBeenCalled();
  });
});

describe('usePanelEdge', () => {
  const on = async (os: typeof Platform.OS, bottom: number) => {
    mockInsets.bottom = bottom;
    jest.replaceProperty(Platform, 'OS', os);
    return (await renderHook(() => usePanelEdge())).result.current;
  };

  it('no Android, o painel fica 8 acima dos botões do sistema', async () => {
    expect((await on('android', 48)).margin).toBe(56);
    expect((await on('android', 0)).margin).toBe(8);
  });

  it('no iPhone, a margem é sempre a mesma e os cantos acompanham o ecrã arredondado', async () => {
    const rounded = await on('ios', 34);
    const square = await on('ios', 0);
    expect([rounded.margin, square.margin]).toEqual([8, 8]);
    expect(rounded.corners.borderBottomLeftRadius).toBeGreaterThan(square.corners.borderBottomLeftRadius);
  });
});

describe('usePullToRefresh', () => {
  it('mostra o indicador só enquanto atualiza', async () => {
    let finish = () => {};
    const { result } = await renderHook(() => usePullToRefresh(() => new Promise<void>((resolve) => (finish = resolve))));
    expect(result.current.refreshing).toBe(false);
    await act(async () => void result.current.onRefresh());
    expect(result.current.refreshing).toBe(true);
    await act(async () => finish());
    expect(result.current.refreshing).toBe(false);
  });

  it('se falhar, o indicador também desaparece', async () => {
    const { result } = await renderHook(() => usePullToRefresh(() => Promise.reject(new Error('sem rede'))));
    await act(async () => void (await result.current.onRefresh().catch(() => {})));
    expect(result.current.refreshing).toBe(false);
  });
});

describe('useStored', () => {
  it('começa por ler, usa o valor de origem e guarda as mudanças', async () => {
    const first = await renderHook(() => useStored('filtro', 'todas'));
    expect(first.result.current[0]).toBe('todas');
    await act(async () => first.result.current[1]('minhas'));
    expect(first.result.current[0]).toBe('minhas');
    await first.unmount();
    const second = await renderHook(() => useStored('filtro', 'todas'));
    expect(second.result.current[0]).toBe('minhas');
  });
});

describe('useTwist', () => {
  const gyroscope = jest.mocked(Gyroscope);
  let read: (m: { x: number; y: number; z: number; timestamp: number }) => void;
  let changeApp: (state: 'active' | 'background') => void;
  const remove = jest.fn();

  beforeEach(() => {
    remove.mockClear();
    gyroscope.addListener.mockClear();
    gyroscope.isAvailableAsync.mockResolvedValue(true);
    gyroscope.addListener.mockImplementation((listener) => {
      read = listener;
      return { remove } as unknown as ReturnType<typeof Gyroscope.addListener>;
    });
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      changeApp = listener as typeof changeApp;
      return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
  });

  it('chama a ação ao rodar o pulso e desliga o sensor ao sair do ecrã', async () => {
    const onTwist = jest.fn();
    const { unmount } = await renderHook(() => useTwist(onTwist));
    for (const y of [6, -6, 6]) {
      read({ x: 0, y, z: 0, timestamp: 0 });
      jest.advanceTimersByTime(200);
    }
    expect(onTwist).toHaveBeenCalledTimes(1);
    await unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('desliga o sensor com a app em segundo plano e volta a ligá-lo', async () => {
    await renderHook(() => useTwist(jest.fn()));
    changeApp('background');
    expect(remove).toHaveBeenCalledTimes(1);
    await act(async () => changeApp('active'));
    expect(gyroscope.addListener).toHaveBeenCalledTimes(2);
  });

  it('não liga o sensor quando está desativado ou o telemóvel não o tem', async () => {
    await renderHook(() => useTwist(jest.fn(), false));
    gyroscope.isAvailableAsync.mockResolvedValue(false);
    await renderHook(() => useTwist(jest.fn()));
    expect(gyroscope.addListener).not.toHaveBeenCalled();
  });
});
