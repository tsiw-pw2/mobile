import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/components/Text';
import { palette, spacing, type } from '@/lib/theme';

type Pair = readonly [string, string];

const PAIRS: Pair[] = [
  [palette.sky, palette.sand],
  [palette.coral, palette.sand],
  [palette.green, palette.sand],
  [palette.coral, palette.sun],
  [palette.sky, palette.sun],
  [palette.green, palette.sun],
];

// Cada praia tem sempre as mesmas cores, em todos os ecrãs e em todos os telemóveis.
const FIXED: [RegExp, Pair][] = [
  [/matosinhos/i, PAIRS[0]],
  [/espinho|ba[ií]a/i, PAIRS[1]],
  [/moledo/i, PAIRS[2]],
  [/costa nova/i, PAIRS[3]],
];

export function awningColors(name: string): Pair {
  const fixed = FIXED.find(([pattern]) => pattern.test(name));
  if (fixed) return fixed[1];
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return PAIRS[hash % PAIRS.length];
}

// Toldo pequeno de quatro riscas que identifica uma praia. `on` é a cor do cartão: uma risca igual passa a branco.
export function MiniAwning({ name, size = 40, on }: { name: string; size?: number; on?: string }) {
  const pair = awningColors(name).map((color) => (color === on ? palette.white : color));
  return (
    <View style={{ width: size, height: size * 1.12, flexDirection: 'row' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[0, 1, 2, 3].map((i) => (
        <View
          key={i}
          style={{ flex: 1, backgroundColor: pair[i % 2], borderBottomLeftRadius: size, borderBottomRightRadius: size, height: i % 2 ? '94%' : '100%' }}
        />
      ))}
    </View>
  );
}

// Faixa de sete riscas no topo de bilhetes e cartões. Os cantos são cortados pelo cartão.
export function AwningBand({ pair = PAIRS[1], height = 36, stripes = 7 }: { pair?: Pair; height?: number; stripes?: number }) {
  return (
    <View style={{ height, flexDirection: 'row' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: stripes }, (_, i) => (
        <View key={i} style={{ flex: 1, backgroundColor: i % 2 ? palette.sun100 : pair[0] }} />
      ))}
    </View>
  );
}

// Toldo do postal: cinco riscas com a ponta redonda.
export function ScallopedAwning({ height, colors: [a, b] = [palette.coral, palette.sun100] }: { height: number; colors?: Pair }) {
  return (
    <View style={{ height, flexDirection: 'row' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={{ flex: 1, backgroundColor: i % 2 ? b : a, borderBottomLeftRadius: 999, borderBottomRightRadius: 999 }} />
      ))}
    </View>
  );
}

export type Stripe = { label: string; value: string; weight: number; color: string };

const MIN_STRIPE = 0.42;

// Toldo grande: a altura de cada risca é o peso desse tipo de resíduo.
export function StripeChart({ stripes, height, style }: { stripes: Stripe[]; height: number; style?: StyleProp<ViewStyle> }) {
  const max = Math.max(...stripes.map((s) => s.weight), 1);
  return (
    <View style={[{ height, flexDirection: 'row' }, style]}>
      {stripes.map((s) => (
        <View
          key={s.label}
          accessible
          accessibilityLabel={`${s.label}: ${s.value} quilos`}
          style={[
            styles.stripe,
            { backgroundColor: s.color, height: height * (MIN_STRIPE + (1 - MIN_STRIPE) * (s.weight / max)) },
          ]}
        >
          <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
            {s.value}
          </Text>
          <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit>
            {s.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stripe: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: spacing.xl + spacing.sm,
    paddingHorizontal: spacing.xs,
    borderBottomLeftRadius: 999,
    borderBottomRightRadius: 999,
  },
  value: { ...type.subheading, textAlign: 'center' },
  name: { ...type.caption, textAlign: 'center' },
});
