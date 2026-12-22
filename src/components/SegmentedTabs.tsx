import { ScrollView, type StyleProp, type ViewStyle } from 'react-native';
import { Chip } from '@/components/ui';
import { spacing } from '@/lib/theme';

type Props<K extends string> = {
  tabs: { key: K; label: string }[];
  selected: K;
  onSelect: (key: K) => void;
  style?: StyleProp<ViewStyle>;
};

// Separadores dentro de um ecrã: chips numa linha que desliza se não couber.
export function SegmentedTabs<K extends string>({ tabs, selected, onSelect, style }: Props<K>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      style={[{ flexGrow: 0, marginHorizontal: -spacing.lg }, style]}
      contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}
    >
      {tabs.map((t) => (
        <Chip key={t.key} label={t.label} selected={t.key === selected} onPress={() => onSelect(t.key)} />
      ))}
    </ScrollView>
  );
}
