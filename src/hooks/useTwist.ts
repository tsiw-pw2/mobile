import { Gyroscope } from 'expo-sensors';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { createTwistDetector } from '@/lib/twist';

// Chama `onTwist` quando o utilizador roda o pulso duas vezes depressa (giroscópio a ~16 leituras/s).
// Pausa com a app em segundo plano para não gastar bateria. Desativado na web.
export function useTwist(onTwist: () => void, enabled = true) {
  const handler = useRef(onTwist);
  useEffect(() => {
    handler.current = onTwist;
  }, [onTwist]);

  useEffect(() => {
    if (!enabled || Platform.OS === 'web') return;
    const detector = createTwistDetector(() => handler.current());
    let sub: ReturnType<typeof Gyroscope.addListener> | null = null;
    let cancelled = false;

    const start = async () => {
      if (sub || cancelled || !(await Gyroscope.isAvailableAsync())) return;
      if (sub || cancelled) return;
      Gyroscope.setUpdateInterval(60);
      sub = Gyroscope.addListener((m) => detector.feed(m, Date.now()));
    };
    const stop = () => {
      sub?.remove();
      sub = null;
      detector.reset();
    };

    void start();
    const appState = AppState.addEventListener('change', (s) => (s === 'active' ? void start() : stop()));
    return () => {
      cancelled = true;
      appState.remove();
      stop();
    };
  }, [enabled]);
}
