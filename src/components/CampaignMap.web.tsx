import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import type { MapBeach, MapPin } from '@/api/types';
import { colors, radius, spacing } from '@/lib/theme';

type Props = {
  pins: MapPin[];
  // Praias sem campanha ativa.
  beaches: MapBeach[];
  selectedId: string | null;
  onSelect: (beachId: string) => void;
};

// react-native-maps não suporta web: mostramos as praias numa lista simples.
export default function CampaignMap({ pins, beaches, selectedId, onSelect }: Props) {
  return (
    <ScrollView style={StyleSheet.absoluteFill} contentContainerStyle={styles.list}>
      <Text style={styles.note}>O mapa interativo está disponível na app Android/iOS.</Text>
      {[...pins, ...beaches].map((pin) => (
        <Pressable
          key={pin.beachId}
          onPress={() => onSelect(pin.beachId)}
          style={[styles.item, pin.beachId === selectedId && { borderColor: colors.primary }]}
        >
          <Text style={styles.title}>{pin.beachName}</Text>
          <Text style={styles.sub}>
            {pin.latitude}, {pin.longitude}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 200 },
  note: { color: colors.textSoft, marginBottom: spacing.sm },
  item: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  title: { fontWeight: '600', color: colors.text },
  sub: { color: colors.muted, fontSize: 13 },
});
