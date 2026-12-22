import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Text } from '@/components/Text';
import { SPRING_SNAPPY } from '@/lib/motion';
import { palette } from '@/lib/theme';

type Props<K extends string> = {
  tabs: { key: K; label: string }[];
  selected: K;
  onSelect: (key: K) => void;
  style?: StyleProp<ViewStyle>;
};

// Separadores com um sublinhado que desliza até ao separador ativo.
export function SegmentedTabs<K extends string>({ tabs, selected, onSelect, style }: Props<K>) {
  const layouts = useRef(new Map<K, { x: number; width: number }>());
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const indicator = useAnimatedStyle(() => ({ width: width.get(), transform: [{ translateX: x.get() }] }));

  useEffect(() => {
    const target = layouts.current.get(selected);
    if (!target) return;
    x.set(withSpring(target.x, SPRING_SNAPPY));
    width.set(withSpring(target.width, SPRING_SNAPPY));
  }, [selected, x, width]);

  function onSegmentLayout(key: K, e: LayoutChangeEvent) {
    const { x: left, width: w } = e.nativeEvent.layout;
    layouts.current.set(key, { x: left, width: w });
    if (key !== selected) return;
    // Primeira medição, rotação do ecrã ou mudança no número de separadores: posicionar sem animar.
    x.set(left);
    width.set(w);
  }

  return (
    <View style={[styles.row, style]} accessibilityRole="tablist">
      {tabs.map((t) => {
        const active = t.key === selected;
        return (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(t.key)}
            onLayout={(e) => onSegmentLayout(t.key, e)}
            style={styles.segment}
          >
            <Text numberOfLines={1} style={[styles.text, active && styles.textActive]}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
      <Animated.View pointerEvents="none" style={[styles.indicator, indicator]} />
    </View>
  );
}

// Conteúdo de um separador: continua montado quando inativo e entra do lado para onde se navegou.
export function TabPanel({
  active,
  from,
  onLayout,
  children,
}: {
  active: boolean;
  from: 1 | -1;
  onLayout?: (e: LayoutChangeEvent) => void;
  children: ReactNode;
}) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(active ? withSpring(1, SPRING_SNAPPY) : 0);
  }, [active, progress]);
  const animated = useAnimatedStyle(() => ({
    opacity: Math.min(progress.get(), 1),
    transform: [{ translateX: (1 - progress.get()) * 24 * from }],
  }));
  return (
    <Animated.View onLayout={active ? onLayout : undefined} style={[!active && styles.hidden, animated]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4, borderBottomWidth: 1, borderBottomColor: palette.neutral200 },
  segment: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  text: { fontSize: 14, lineHeight: 20, fontWeight: '500', color: palette.neutral500 },
  textActive: { color: palette.neutral950 },
  indicator: { position: 'absolute', left: 0, bottom: -1, height: 2, borderRadius: 1, backgroundColor: palette.blue500 },
  hidden: { display: 'none' },
});
