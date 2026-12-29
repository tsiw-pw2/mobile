import { StyleSheet, View } from 'react-native';
import type { WasteByTypeRow } from '@/api/types';
import { Text } from '@/components/Text';
import { ProgressBar } from '@/components/ui';
import { formatKg, plural } from '@/lib/domain';
import { colors, spacing, type } from '@/lib/theme';

const unitsOf = (row: WasteByTypeRow) => plural(row.units, 'unidade', 'unidades');

// Peso e unidades por tipo de resíduo, do maior para o menor, em proporção do total.
export function WasteBars({ rows }: { rows: WasteByTypeRow[] }) {
  const total = rows.reduce((sum, r) => sum + r.weightKg, 0) || 1;
  const sorted = [...rows].sort((a, b) => b.weightKg - a.weightKg);
  return (
    <View style={{ gap: spacing.xl }}>
      {sorted.map((r) => (
        <View key={r.typeName} style={{ gap: spacing.sm }} accessible accessibilityLabel={`${r.typeName}: ${formatKg(r.weightKg)}, ${unitsOf(r)}`}>
          <View style={styles.between}>
            <Text style={[type.bodyMedium, { flex: 1 }]}>
              {r.typeName} <Text style={styles.units}>{unitsOf(r)}</Text>
            </Text>
            <Text style={type.bodyMedium}>{formatKg(r.weightKg)}</Text>
          </View>
          <ProgressBar value={r.weightKg / total} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  units: { ...type.small, color: colors.textSoft },
});
