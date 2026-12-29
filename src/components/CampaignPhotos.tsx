import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useAddCampaignPhoto, useCampaignPhotos, useDeleteCampaignPhoto } from '@/api/queries';
import type { CampaignPhoto } from '@/api/types';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Button, photoUri } from '@/components/ui';
import { errorMessage } from '@/lib/domain';
import { colors, palette, radius, spacing, type } from '@/lib/theme';

// A API aceita até 2 MB e não aceita HEIC, o formato de origem do iPhone.
const OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 0.3,
  preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
};

export function CampaignPhotos({ campaignId, canManage }: { campaignId: string; canManage: boolean }) {
  const tray = useTray();
  const photos = useCampaignPhotos(campaignId);
  const add = useAddCampaignPhoto();
  const remove = useDeleteCampaignPhoto();
  const [source, setSource] = useState<'camera' | 'library' | null>(null);
  const items = photos.data ?? [];

  async function pick(from: 'camera' | 'library') {
    setSource(from);
    try {
      if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        await tray.warn({ title: 'Sem acesso à câmara', message: 'Autoriza-a nas definições do telemóvel, ou escolhe uma fotografia que já tenhas.' });
        return;
      }
      const result = from === 'camera' ? await ImagePicker.launchCameraAsync(OPTIONS) : await ImagePicker.launchImageLibraryAsync(OPTIONS);
      if (result.canceled) return;
      const [{ uri, mimeType }] = result.assets;
      await add.mutateAsync({ campaignId, photo: { uri, mimeType: mimeType ?? 'image/jpeg' } });
    } catch (e) {
      tray.error(e);
    } finally {
      setSource(null);
    }
  }

  function confirmRemove(photo: CampaignPhoto) {
    void tray.ask({
      title: 'Apagar esta fotografia?',
      message: 'Deixa de aparecer a quem participou.',
      confirmLabel: 'Apagar',
      destructive: true,
      run: async () => {
        await remove.mutateAsync({ campaignId, photoId: photo.id });
        return { title: 'Fotografia apagada' };
      },
    });
  }

  if (photos.isPending || (items.length === 0 && !canManage && !photos.error)) return null;
  return (
    <View style={{ gap: spacing.md }}>
      <Text style={type.label}>Fotografias</Text>
      {!photos.data ? (
        <Text style={styles.soft}>{errorMessage(photos.error)}</Text>
      ) : items.length === 0 ? (
        <Text style={styles.soft}>Junta fotografias do que recolheram. Quem participou também as vê.</Text>
      ) : (
        <View style={styles.grid}>
          {items.map((photo, i) => (
            <Pressable
              key={photo.id}
              disabled={!canManage}
              onPress={() => confirmRemove(photo)}
              accessibilityRole={canManage ? 'button' : 'image'}
              accessibilityLabel={`Fotografia ${i + 1} de ${items.length}`}
              accessibilityHint={canManage ? 'Toca para apagar' : undefined}
              style={styles.cell}
            >
              <Image source={{ uri: photoUri(photo.url) }} style={styles.image} accessibilityIgnoresInvertColors />
            </Pressable>
          ))}
        </View>
      )}
      {canManage ? (
        <View style={styles.actions}>
          <Button title="Tirar fotografia" small variant="secondary" onPress={() => void pick('camera')} loading={source === 'camera'} disabled={source != null} />
          <Button title="Escolher" small variant="secondary" onPress={() => void pick('library')} loading={source === 'library'} disabled={source != null} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  soft: { ...type.small, color: colors.textSoft },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: { width: '31%', aspectRatio: 1, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: palette.neutral100 },
  image: { width: '100%', height: '100%' },
  actions: { flexDirection: 'row', gap: spacing.sm },
});
