import { StyleSheet, View } from 'react-native';
import { useDiscardPending } from '@/api/queries';
import type { PendingCollection } from '@/api/types';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Card, IconButton, IconCircle } from '@/components/ui';
import { formatDateTime, formatKg } from '@/lib/domain';
import { colors, palette, spacing, type } from '@/lib/theme';

// Recolha guardada no telemóvel, ainda por enviar ou recusada pela API.
export function PendingCollectionCard({ item, showCampaign }: { item: PendingCollection; showCampaign?: boolean }) {
  const tray = useTray();
  const discard = useDiscardPending();

  function remove() {
    void tray.ask({
      title: 'Apagar este peso?',
      message: `${item.wasteName}, ${formatKg(item.actualWeightKg)}. Ainda não foi enviado e perde-se.`,
      confirmLabel: 'Apagar',
      destructive: true,
      run: async () => {
        await discard.mutateAsync(item.id);
        return { title: 'Peso apagado' };
      },
    });
  }

  return (
    <Card style={styles.row}>
      <IconCircle icon={item.error ? 'triangle-alert' : 'cloud-upload'} color={item.error ? palette.coral : palette.sun} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>
          {item.wasteName}
        </Text>
        <Text style={styles.sub}>
          {item.beachName} · {formatKg(item.actualWeightKg)}
        </Text>
        {showCampaign ? <Text style={styles.sub}>{item.campaignTitle}</Text> : null}
        <Text style={[styles.meta, item.error ? { color: colors.danger } : null]}>
          {item.error ? `Não foi aceite: ${item.error}` : `Por enviar · ${formatDateTime(item.createdAt)}`}
        </Text>
      </View>
      <IconButton icon="trash-2" label="Apagar peso por enviar" onPress={remove} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { ...type.bodyMedium },
  sub: { ...type.small, color: colors.textSoft },
  meta: { ...type.caption, color: colors.textSoft, marginTop: 2 },
});
