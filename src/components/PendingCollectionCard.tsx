import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { useDiscardPending } from '@/api/queries';
import type { PendingCollection } from '@/api/types';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Card } from '@/components/ui';
import { formatDateTime, formatKg } from '@/lib/domain';
import { colors, palette, spacing } from '@/lib/theme';

// Recolha guardada no telemóvel, ainda por enviar ou recusada pela API.
export function PendingCollectionCard({ item, showCampaign }: { item: PendingCollection; showCampaign?: boolean }) {
  const tray = useTray();
  const discard = useDiscardPending();

  function remove() {
    void tray.ask({
      title: 'Apagar recolha por enviar?',
      message: `${item.wasteName}, ${formatKg(item.actualWeightKg)}. Ainda não foi enviada e perde-se.`,
      icon: 'trash-outline',
      confirmLabel: 'Apagar',
      destructive: true,
      run: async () => {
        await discard.mutateAsync(item.id);
        return { title: 'Recolha apagada' };
      },
    });
  }

  return (
    <Card style={styles.row}>
      <Ionicons name={item.error ? 'alert-circle-outline' : 'cloud-upload-outline'} size={22} color={item.error ? colors.danger : palette.neutral700} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>
          {item.unitQuantity} × {item.wasteName}
        </Text>
        <Text style={styles.sub}>
          {item.beachName} · {formatKg(item.actualWeightKg)}
        </Text>
        {showCampaign ? <Text style={styles.sub}>{item.campaignTitle}</Text> : null}
        <Text style={[styles.meta, item.error ? { color: colors.danger } : null]}>
          {item.error ? `Não foi aceite: ${item.error}` : `Por enviar · ${formatDateTime(item.createdAt)}`}
        </Text>
      </View>
      <Pressable onPress={remove} hitSlop={12} accessibilityRole="button" accessibilityLabel="Apagar recolha por enviar">
        <Ionicons name="trash-outline" size={20} color={colors.danger} />
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  title: { fontSize: 15, fontWeight: '600', color: colors.text },
  sub: { color: colors.textSoft, fontSize: 13, marginTop: 1 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 2 },
});
