import { useCallback, useEffect, useState } from 'react';
import { readValue, writeValue } from '@/lib/storage';

// Valor guardado neste telemóvel; undefined enquanto não foi lido.
export function useStored<T>(key: string, fallback: T): [T | undefined, (value: T) => void] {
  const [value, setValue] = useState<T>();
  useEffect(() => {
    let cancelled = false;
    void readValue(key, fallback).then((stored) => {
      if (!cancelled) setValue(stored);
    });
    return () => {
      cancelled = true;
    };
    // `fallback` só conta na primeira leitura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const save = useCallback(
    (next: T) => {
      setValue(next);
      void writeValue(key, next);
    },
    [key],
  );
  return [value, save];
}
