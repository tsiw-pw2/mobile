import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FormScroll } from '@/components/form';
import { Text } from '@/components/Text';
import { IconButton, StepProgress } from '@/components/ui';
import { EndReachedContext, useEndReachedSource } from '@/hooks/useEndReached';
import { colors, spacing, type } from '@/lib/theme';

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

type HeaderProps = {
  title: string;
  subtitle?: string | null;
  // Linha pequena por cima do título.
  eyebrow?: string;
  // Botão redondo no topo: voltar, fechar ou nenhum (separadores).
  leading?: 'back' | 'close' | 'none';
  onLeading?: () => void;
  right?: ReactNode;
  steps?: { step: number; total: number };
  elevated?: boolean;
};

// Topo de todos os ecrãs: botão redondo, passos opcionais e título grande, sempre presente (também a carregar e com erro).
export function ScreenHeader({ title, subtitle, eyebrow, leading = 'back', onLeading = goBack, right, steps, elevated }: HeaderProps) {
  const button = leading === 'none' ? null : (
    <IconButton icon={leading === 'back' ? 'chevron-left' : 'x'} label={leading === 'back' ? 'Voltar' : 'Fechar'} onPress={onLeading} elevated={elevated} />
  );
  const heading = (
    // Só estica ao lado de `right`: sozinho na coluna, ficaria com altura 0 e o conteúdo tapava o título.
    <View style={{ flex: !button && right ? 1 : undefined, gap: spacing.xs }}>
      {eyebrow ? <Text style={type.body}>{eyebrow}</Text> : null}
      <Text style={type.title} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
  return (
    <View style={styles.header}>
      {button || right ? (
        <View style={styles.bar}>
          {button ?? heading}
          {steps ? <StepProgress {...steps} style={styles.steps} /> : button ? <View style={{ flex: 1 }} /> : null}
          {right}
        </View>
      ) : null}
      {button || !right ? heading : null}
    </View>
  );
}

type ScreenProps = HeaderProps & {
  children?: ReactNode;
  // Fica preso em baixo e sobe com o teclado.
  footer?: ReactNode;
  // Páginas com campos e sem rodapé: deslizam até ao campo ativo. Com rodapé, já o fazem.
  form?: boolean;
  // Quando o conteúdo já é uma lista ou trata do seu próprio scroll.
  fixed?: boolean;
  background?: string;
  bottomSpace?: number;
  refreshControl?: ReactElement<ComponentProps<typeof import('react-native').RefreshControl>>;
  contentStyle?: StyleProp<ViewStyle>;
};

// Espaço entre o rodapé e o teclado aberto.
const KEYBOARD_GAP = spacing.md;

export function Screen({ children, footer, form, fixed, background = colors.background, bottomSpace, refreshControl, contentStyle, ...header }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const [footerHeight, setFooterHeight] = useState(0);
  const { subscribe, onScroll } = useEndReachedSource();
  const bottom = bottomSpace ?? Math.max(insets.bottom, spacing.lg);
  const content = [styles.content, { paddingBottom: footer ? spacing.lg : bottom + spacing.lg }, contentStyle];
  // Com o teclado aberto, o rodapé perde a margem de baixo e fica logo acima dele.
  const lowered = bottom - KEYBOARD_GAP;
  return (
    <EndReachedContext.Provider value={subscribe}>
      <View style={[styles.page, { paddingTop: insets.top + spacing.sm, backgroundColor: background }]}>
        <ScreenHeader {...header} />
        {fixed ? (
          <View style={{ flex: 1 }}>{children}</View>
        ) : form || footer ? (
          <FormScroll contentContainerStyle={content} refreshControl={refreshControl} onScroll={onScroll} footerHeight={footer ? footerHeight - lowered : 0}>
            {children}
          </FormScroll>
        ) : (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={content} keyboardShouldPersistTaps="handled" refreshControl={refreshControl} onScroll={onScroll} scrollEventThrottle={16}>
            {children}
          </ScrollView>
        )}
        {footer ? (
          // Acompanha o teclado, imagem a imagem, para o botão principal estar sempre à mão.
          <KeyboardStickyView
            offset={{ opened: lowered }}
            onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)}
            style={[styles.footer, { paddingBottom: bottom, backgroundColor: background }]}
          >
            {footer}
          </KeyboardStickyView>
        ) : null}
      </View>
    </EndReachedContext.Provider>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: { paddingHorizontal: spacing.lg, gap: spacing.xl, paddingBottom: spacing.lg },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  steps: { flex: 1, marginRight: 44 },
  subtitle: { ...type.body, color: colors.textSoft },
  content: { flexGrow: 1, paddingHorizontal: spacing.lg },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm },
});
