import { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

type Listener = () => void;

// Liga o scroll de um ecrã às listas que vivem lá dentro.
export const EndReachedContext = createContext<((listener: Listener) => () => void) | null>(null);

// Para o ecrã: avisa as listas quando falta menos de um ecrã para o fim.
export function useEndReachedSource() {
  const listeners = useRef(new Set<Listener>());
  return useMemo(
    () => ({
      subscribe: (listener: Listener) => {
        listeners.current.add(listener);
        return () => void listeners.current.delete(listener);
      },
      onScroll: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
        const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
        const left = contentSize.height - contentOffset.y - layoutMeasurement.height;
        if (left < layoutMeasurement.height) listeners.current.forEach((listener) => listener());
      },
    }),
    [],
  );
}

// Para a lista: corre quando o ecrã está quase no fim.
export function useEndReached(listener: Listener) {
  const subscribe = useContext(EndReachedContext);
  useEffect(() => subscribe?.(listener), [subscribe, listener]);
}
