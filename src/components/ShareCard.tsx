import type { ReactNode, Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { ScallopedAwning } from '@/components/Awning';
import { Mascot } from '@/components/Mascot';
import { Text } from '@/components/Text';
import { palette, radius, spacing, type } from '@/lib/theme';

type Props = { ref?: Ref<React.ComponentRef<typeof View>>; intro: string; value: string; text: string; detail?: string; children?: ReactNode };

// Cartão amarelo com toldo, feito para sair da app como imagem.
export function ShareCard({ ref, intro, value, text, detail, children }: Props) {
  return (
    <View ref={ref} collapsable={false} style={styles.card}>
      <ScallopedAwning height={120} />
      <View style={styles.body}>
        {intro ? <Text style={type.subheading}>{intro}</Text> : null}
        <Text style={type.number} adjustsFontSizeToFit numberOfLines={1}>
          {value}
        </Text>
        <Text style={type.subheading}>{text}</Text>
        {children}
        {detail ? <Text style={[type.smallMedium, { marginTop: spacing.lg }]}>{detail}</Text> : null}
        <View style={styles.bottom}>
          <Mascot size={96} />
          <Text style={type.label}>Mariva</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: 300, alignSelf: 'center', borderRadius: radius.card, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: palette.sun },
  body: { padding: 20, paddingTop: spacing.xxl, gap: spacing.xs },
  bottom: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: spacing.lg },
});
