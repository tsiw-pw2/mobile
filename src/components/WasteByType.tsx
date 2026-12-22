import { StyleSheet, View } from 'react-native';
import type { CampaignMetrics } from '@/api/types';
import { Text } from '@/components/Text';
import { Card } from '@/components/ui';
import { formatKg } from '@/lib/domain';
import { colors } from '@/lib/theme';

export function WasteByType({ rows }: { rows: CampaignMetrics['wasteByType'] }) {
  return (
    <Card>
      {rows.map((row) => (
        <View key={row.typeName} style={styles.row}>
          <Text style={styles.name}>{row.typeName}</Text>
          <Text style={styles.value}>
            {row.units} un. · {formatKg(row.weightKg)}
          </Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  name: { fontWeight: '600', color: colors.text },
  value: { color: colors.textSoft, fontSize: 14 },
});
