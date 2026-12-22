import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import { Linking, Platform, Share, type View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { API_URL } from './config';

// Partilhar um cartão como imagem. No menu do iPhone também há "Guardar imagem".
export async function shareView(ref: RefObject<ComponentRef<typeof View> | null>): Promise<void> {
  if (Platform.OS === 'web') throw new Error('A partilha de imagens só funciona no telemóvel.');
  const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
}

export async function shareText(message: string): Promise<void> {
  await Share.share({ message });
}

export const openDirections = (b: { latitude: string; longitude: string }) => {
  const point = `${b.latitude},${b.longitude}`;
  return Linking.openURL(
    Platform.OS === 'ios' ? `https://maps.apple.com/?daddr=${point}` : `https://www.google.com/maps/dir/?api=1&destination=${point}`,
  );
};

// O evento abre no calendário do telemóvel, que pede para confirmar.
export const addToCalendar = (campaignId: string) => Linking.openURL(`${API_URL}/campaigns/public/${campaignId}/calendar.ics`);
