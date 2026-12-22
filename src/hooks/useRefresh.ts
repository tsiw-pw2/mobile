import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

// Puxar para atualizar: o indicador só aparece quando foi o utilizador a pedir.
export function usePullToRefresh(refresh: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };
  return { refreshing, onRefresh };
}

// Atualizar os dados ao voltar ao ecrã. Na primeira vez não faz nada: a consulta já os está a pedir.
export function useRefreshOnFocus(queryKey: QueryKey) {
  const client = useQueryClient();
  const first = useRef(true);
  const key = JSON.stringify(queryKey);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      void client.invalidateQueries({ queryKey: JSON.parse(key) as QueryKey });
    }, [client, key]),
  );
}
