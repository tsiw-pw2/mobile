import { ScrollView, StyleSheet } from 'react-native';
import { Chip } from '@/components/ui';
import { palette, spacing } from '@/lib/theme';
import type { CampaignMapProps, MapHandle } from './CampaignMap';

export type { MapHandle };

// react-native-maps não suporta o browser (só usado em desenvolvimento): mostra as praias em lista.
export default function CampaignMap({ beaches, active, selectedId, onSelect }: CampaignMapProps) {
  return (
    <ScrollView style={[StyleSheet.absoluteFill, { backgroundColor: palette.brand100 }]} contentContainerStyle={styles.list}>
      {beaches.map((b) => (
        <Chip key={b.beachId} label={`${b.beachName}${active.has(b.beachId) ? ' •' : ''}`} selected={b.beachId === selectedId} onPress={() => onSelect(b.beachId)} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, padding: spacing.lg, paddingTop: 120 },
});
