import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { IconButton } from '@/components/ui';
import { useDragToClose } from '@/hooks/useDragToClose';
import { DRAWER_CLOSE, DRAWER_OPEN } from '@/lib/motion';
import { colors, palette, radius, spacing, type } from '@/lib/theme';

type Props = {
  title: string;
  open: boolean;
  onClose: () => void;
  // Seta para trás no título, quando o painel tem um segundo nível.
  onBack?: () => void;
  // Sem altura, ocupa quase o ecrã todo.
  height?: number;
  // Botões fixos em baixo.
  footer?: (close: (then?: () => void) => void) => ReactNode;
  // `close` desce o painel e só depois corre a ação (ex.: abrir outro ecrã).
  children: (close: (then?: () => void) => void) => ReactNode;
};

// Painel que sobe do fundo por cima do ecrã, com título e conteúdo que desliza. Arrastar para baixo fecha.
export function Drawer({ title, open, onClose, onBack, height: wanted, footer, children }: Props) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, spacing.lg);
  const full = height - insets.top - 56;
  const panelHeight = wanted ? Math.min(wanted + bottom, full) : full;
  const [leaving, setLeaving] = useState<{ then?: () => void } | null>(null);
  const progress = useSharedValue(0);
  const close = (then?: () => void) => setLeaving((current) => current ?? { then });
  const { drag, scrollY, handlers, contentHandlers, scrollProps } = useDragToClose(() => close(), !leaving);
  const backdrop = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.get()) * panelHeight + drag.get() }] }));

  // Outro título é outro conteúdo: começa no topo.
  useEffect(() => scrollY.set(0), [title, scrollY]);

  const finish = useEffectEvent((then?: () => void) => {
    drag.set(0);
    scrollY.set(0);
    setLeaving(null);
    onClose();
    then?.();
  });

  // Desce primeiro e só no fim sai do ecrã.
  useEffect(() => {
    if (!leaving) return;
    progress.set(withTiming(0, DRAWER_CLOSE));
    const timer = setTimeout(() => finish(leaving.then), DRAWER_CLOSE.duration);
    return () => clearTimeout(timer);
  }, [leaving, progress]);

  return (
    <Modal visible={open} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => (onBack ? onBack() : close())}>
      <Animated.View style={[styles.backdrop, backdrop]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityRole="button" accessibilityLabel="Fechar" />
      </Animated.View>
      <Animated.View
        onLayout={() => {
          if (!leaving) progress.set(withTiming(1, DRAWER_OPEN));
        }}
        style={[styles.panel, { height: panelHeight }, panel]}
        accessibilityViewIsModal
      >
        <View {...handlers}>
          <View style={styles.handle} />
          <View style={styles.header}>
            {onBack ? <IconButton icon="chevron-left" label="Voltar" onPress={onBack} /> : null}
            <Text style={[type.heading, { flex: 1 }]} accessibilityRole="header">
              {title}
            </Text>
            <IconButton icon="x" label="Fechar" onPress={() => close()} />
          </View>
        </View>
        <View style={{ flex: 1 }} {...contentHandlers}>
          <ScrollView
            key={title}
            {...scrollProps}
            style={{ flex: 1 }}
            contentContainerStyle={[styles.content, { paddingBottom: footer ? spacing.lg : bottom + spacing.lg }]}
          >
            {children(close)}
          </ScrollView>
        </View>
        {footer ? <View style={[styles.footer, { paddingBottom: bottom }]} {...handlers}>{footer(close)}</View> : null}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.backdrop },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderCurve: 'continuous',
    backgroundColor: palette.white,
    overflow: 'hidden',
  },
  handle: { alignSelf: 'center', width: 40, height: 4, marginTop: spacing.sm, borderRadius: 2, backgroundColor: palette.neutral300 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.sm },
  content: { flexGrow: 1, paddingHorizontal: spacing.lg },
  footer: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
});
