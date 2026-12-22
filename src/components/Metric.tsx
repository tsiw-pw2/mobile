import { StyleSheet, View } from 'react-native';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Text } from '@/components/Text';
import { palette, radius, shadows, spacing } from '@/lib/theme';

// Cartão pequeno com um número; usa-se em linha, dentro de `Metrics`.
export function Metric({ value, label, format }: { value: number; label: string; format?: (n: number) => string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.label}>{label}</Text>
      <AnimatedNumber value={value} format={format} style={styles.value} />
    </View>
  );
}

export function Metrics({ children }: { children: React.ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  metric: {
    flex: 1,
    backgroundColor: palette.white,
    borderRadius: radius.md,
    boxShadow: shadows.card,
    padding: spacing.md,
  },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '500', color: palette.neutral500 },
  value: { fontSize: 18, lineHeight: 26, fontWeight: '500', color: palette.neutral950, fontVariant: ['tabular-nums'] },
});
