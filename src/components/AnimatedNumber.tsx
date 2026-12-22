import { useEffect, useRef, useState } from 'react';
import type { StyleProp, TextStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { Text } from '@/components/Text';

const DURATION_MS = 700;

// Número que conta desde o valor anterior até ao novo.
export function AnimatedNumber({
  value,
  format = (n) => String(Math.round(n)),
  style,
}: {
  value: number;
  format?: (n: number) => string;
  style?: StyleProp<TextStyle>;
}) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(0);
  const current = useRef(0);

  useEffect(() => {
    const start = current.current;
    if (reduceMotion || start === value) return;
    let frame = 0;
    let startedAt: number | null = null;
    const tick = (now: number) => {
      startedAt ??= now;
      const t = Math.min((now - startedAt) / DURATION_MS, 1);
      const next = t === 1 ? value : start + (value - start) * (1 - Math.pow(1 - t, 4));
      current.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduceMotion]);

  return (
    <Text style={[style, { fontVariant: ['tabular-nums'] }]} accessibilityLabel={format(value)}>
      {format(reduceMotion ? value : shown)}
    </Text>
  );
}
