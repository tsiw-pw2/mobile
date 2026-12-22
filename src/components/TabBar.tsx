import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/Icon';
import { palette, radius, shadows, spacing } from '@/lib/theme';

const BAR_HEIGHT = 64;
const ITEM = 60;
const CIRCLE = 52;

const ICONS: Record<string, IconName> = {
  dashboard: 'chart-column',
  campaigns: 'calendar',
  index: 'map',
  impact: 'chart-column',
  people: 'users',
  profile: 'user',
};

// Espaço que a barra ocupa em baixo: o conteúdo dos separadores acaba acima dela.
export function useTabBarSpace() {
  const { bottom } = useSafeAreaInsets();
  return BAR_HEIGHT + Math.max(bottom - spacing.md, spacing.md);
}

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

// Pílula preta só com ícones; o separador ativo é um círculo branco com o ícone a preto.
export function TabBar({ state, descriptors, emitter, navigateToTab }: TabBarProps) {
  const bottom = useTabBarSpace() - BAR_HEIGHT;
  return (
    <View style={[styles.anchor, { bottom }]} pointerEvents="box-none">
      <View style={styles.bar} accessibilityRole="tablist">
        {state.routes.map((route, i) => {
          const active = state.index === i;
          const { title } = descriptors[route.key].options;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={title}
              accessibilityState={{ selected: active }}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!active && !event.defaultPrevented) navigateToTab(route.key);
              }}
              style={styles.item}
            >
              <View style={[styles.circle, active && styles.circleActive]}>
                <Icon name={ICONS[route.name]} color={active ? palette.neutral900 : palette.white} />
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bar: {
    flexDirection: 'row',
    height: BAR_HEIGHT,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    backgroundColor: palette.neutral900,
    boxShadow: shadows.elevated,
  },
  item: { width: ITEM, height: BAR_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: 'center', justifyContent: 'center' },
  circleActive: { backgroundColor: palette.white },
});
