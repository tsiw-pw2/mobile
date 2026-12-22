import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { goBack } from '@/components/Screen';
import { Text } from '@/components/Text';
import { IconButton, StepProgress } from '@/components/ui';
import { palette, spacing, type } from '@/lib/theme';

export type StoryControls = { next: () => void; restart: () => void };

export type StorySlide = {
  key: string;
  background: string;
  dark?: boolean;
  // Espera por uma resposta: tocar fora das opções não avança.
  locked?: boolean;
  // Por trás dos segmentos, a partir do topo do ecrã.
  backdrop?: ReactNode;
  content: ReactNode | ((controls: StoryControls) => ReactNode);
};

// Retrospetiva: avança só com o toque (à esquerda recua) e sem animação entre ecrãs.
export function StoryPlayer({ title, slides }: { title: string; slides: StorySlide[] }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const slide = slides[Math.min(index, slides.length - 1)];
  const last = index >= slides.length - 1;
  const next = () => setIndex((i) => Math.min(i + 1, slides.length - 1));
  const back = () => setIndex((i) => Math.max(i - 1, 0));
  const ink = slide.dark ? palette.white : palette.neutral900;

  return (
    <View style={{ flex: 1, backgroundColor: slide.background }}>
      <StatusBar style={slide.dark ? 'light' : 'dark'} />
      {slide.backdrop}
      <Pressable
        accessible={false}
        style={{ flex: 1, paddingTop: insets.top + spacing.sm }}
        onPress={(e) => {
          if (e.nativeEvent.pageX < width * 0.3) back();
          else if (!slide.locked && !last) next();
        }}
      >
        <View style={styles.top}>
          <StepProgress step={index + 1} total={slides.length} color={ink} />
          <View style={styles.bar}>
            <Text style={[type.heading, { flex: 1, color: ink }]} accessibilityRole="header">
              {title}
            </Text>
            <IconButton icon="x" label="Fechar" elevated onPress={goBack} />
          </View>
        </View>
        <View key={slide.key} style={[styles.content, { paddingBottom: Math.max(insets.bottom, spacing.xl) }]}>
          {typeof slide.content === 'function' ? slide.content({ next, restart: () => setIndex(0) }) : slide.content}
        </View>
      </Pressable>
      {/* Para leitores de ecrã, que não conseguem tocar "num lado do ecrã". */}
      {last || slide.locked ? null : <Pressable onPress={next} accessibilityRole="button" accessibilityLabel="Seguinte" style={[styles.next, { bottom: insets.bottom }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: spacing.lg, gap: spacing.md },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingLeft: spacing.sm },
  content: { flex: 1, paddingHorizontal: spacing.xl },
  next: { position: 'absolute', right: 0, width: 120, height: 56 },
});
