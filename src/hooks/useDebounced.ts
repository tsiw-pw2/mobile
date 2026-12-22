import { useEffect, useState } from 'react';

// Valor que só muda depois de `delay` ms sem alterações (para não pesquisar a cada tecla).
export function useDebounced<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}
