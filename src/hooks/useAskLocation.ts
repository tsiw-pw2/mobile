import * as Location from 'expo-location';
import { useCallback } from 'react';
import { Linking } from 'react-native';
import { useTray } from '@/components/Tray';

// Pede a localização só quando é precisa. Se for recusada, explica a alternativa (`message`) e leva às definições.
export function useAskLocation() {
  const tray = useTray();
  return useCallback(
    async (message: string): Promise<boolean> => {
      const { granted, canAskAgain } = await Location.requestForegroundPermissionsAsync();
      if (granted) return true;
      const open = await tray.ask({ title: 'Sem acesso à localização', message, confirmLabel: canAskAgain ? 'Percebi' : 'Abrir definições' });
      if (open && !canAskAgain) void Linking.openSettings();
      return false;
    },
    [tray],
  );
}
