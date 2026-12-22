import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mascot, type Mood } from '@/components/Mascot';
import { goBack, ScreenHeader } from '@/components/Screen';
import { Text } from '@/components/Text';
import { IconButton } from '@/components/ui';
import { palette, radius, spacing, type } from '@/lib/theme';

type Props = {
  color?: string;
  mood?: Mood;
  // Título da página, na linha do botão de fechar.
  heading: string;
  // A frase principal, por baixo da mascote.
  title: string;
  subtitle?: string;
  detail?: string;
  onClose?: () => void;
  children?: ReactNode;
  footer?: ReactNode;
};

// Topo de cor com a mascote e a frase principal; o resto da página fica em branco.
export function HeroScreen({ color = palette.green, mood, heading, title, subtitle, detail, onClose = goBack, children, footer }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.page}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={[styles.hero, { backgroundColor: color, paddingTop: insets.top + spacing.sm }]}>
          <View style={styles.header}>
            <ScreenHeader title={heading} leading="none" right={<IconButton icon="x" label="Fechar" elevated onPress={onClose} />} />
          </View>
          <Mascot size={120} mood={mood} />
          <Text style={styles.title} adjustsFontSizeToFit numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          {detail ? <Text style={styles.detail}>{detail}</Text> : null}
        </View>
        <View style={styles.content}>{children}</View>
      </ScrollView>
      {footer ? <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: palette.white },
  hero: { alignItems: 'center', paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, borderBottomLeftRadius: radius.sheet, borderBottomRightRadius: radius.sheet, borderCurve: 'continuous' },
  title: { ...type.number, textAlign: 'center', marginTop: spacing.xl },
  subtitle: { ...type.label, textAlign: 'center', marginTop: spacing.sm },
  detail: { ...type.body, textAlign: 'center', marginTop: spacing.xs },
  content: { flexGrow: 1, padding: spacing.lg, paddingTop: spacing.xl },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm },
  header: { alignSelf: 'stretch', marginHorizontal: -spacing.xl },
});
