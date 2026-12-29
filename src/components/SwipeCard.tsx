import * as Haptics from 'expo-haptics';
import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { PanResponder, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '@/components/Icon';
import { Text } from '@/components/Text';
import { DRAWER_CLOSE, SPRING_SHEET } from '@/lib/motion';
import { palette, radius, spacing, type } from '@/lib/theme';

export type SwipeSide = 'left' | 'right';

export type SwipeCardHandle = {
  // Sai do ecrã por esse lado.
  leave: (side: SwipeSide) => void;
  // Fica inclinado para esse lado, à espera de confirmação.
  hold: (side: SwipeSide) => void;
  back: () => void;
};

type Props = {
  ref?: Ref<SwipeCardHandle>;
  // O de cima; o seguinte fica por baixo, mais pequeno, até ser a sua vez.
  active: boolean;
  disabled?: boolean;
  left: { label: string; icon: IconName };
  right: { label: string; icon: IconName };
  onSwipe: (side: SwipeSide) => void;
  children: ReactNode;
};

// Distância, ou velocidade, a partir da qual largar conta como resposta.
const SWIPE_PX = 110;
const SWIPE_SPEED = 0.8;
const MIN_FLICK_PX = 40;
const HOLD_PX = 90;

// Cartão que se responde a deslizar para os lados. Quem o usa tem de dar também botões para as duas respostas.
export function SwipeCard({ ref, active, disabled, left, right, onSwipe, children }: Props) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const depth = useSharedValue(active ? 0 : 1);
  // Já passou o ponto em que largar conta: o telemóvel vibra uma vez.
  const past = useSharedValue(false);

  useEffect(() => {
    depth.set(withSpring(active ? 0 : 1, SPRING_SHEET));
  }, [active, depth]);

  const sign = (side: SwipeSide) => (side === 'right' ? 1 : -1);
  useImperativeHandle(ref, () => ({
    leave: (side) => x.set(withTiming(sign(side) * width * 1.4, { duration: DRAWER_CLOSE.duration })),
    hold: (side) => x.set(withSpring(sign(side) * HOLD_PX, SPRING_SHEET)),
    back: () => x.set(withSpring(0, SPRING_SHEET)),
  }));

  const latest = useRef({ active, disabled, onSwipe });
  useEffect(() => {
    latest.current = { active, disabled, onSwipe };
  });

  // Criado uma só vez: se a lista atualizar a meio do gesto, a resposta não se perde.
  // eslint-disable-next-line react-hooks/refs -- o gesto só lê a ref quando o dedo mexe, nunca ao desenhar
  const [pan] = useState(() =>
    PanResponder.create({
      // Só gestos claramente horizontais: na vertical, a página continua a deslizar.
      onMoveShouldSetPanResponder: (_e, g) => latest.current.active && !latest.current.disabled && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_e, g) => {
        x.set(g.dx);
        const now = Math.abs(g.dx) > SWIPE_PX;
        if (now !== past.get()) {
          past.set(now);
          if (now) void Haptics.selectionAsync();
        }
      },
      onPanResponderRelease: (_e, g) => {
        past.set(false);
        const flick = Math.abs(g.vx) > SWIPE_SPEED && Math.abs(g.dx) > MIN_FLICK_PX && Math.sign(g.vx) === Math.sign(g.dx);
        if (Math.abs(g.dx) > SWIPE_PX || flick) latest.current.onSwipe(g.dx > 0 ? 'right' : 'left');
        else x.set(withSpring(0, SPRING_SHEET));
      },
      onPanResponderTerminate: () => {
        past.set(false);
        x.set(withSpring(0, SPRING_SHEET));
      },
    }),
  );

  const card = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: depth.get() * spacing.xl }, { rotate: `${interpolate(x.get(), [-width, width], [-14, 14])}deg` }, { scale: 1 - depth.get() * 0.08 }],
  }));
  const rightMark = useAnimatedStyle(() => ({ opacity: interpolate(x.get(), [20, SWIPE_PX], [0, 1], 'clamp') }));
  const leftMark = useAnimatedStyle(() => ({ opacity: interpolate(x.get(), [-SWIPE_PX, -20], [1, 0], 'clamp') }));

  return (
    <Animated.View
      {...pan.panHandlers}
      style={[card, !active && styles.under]}
      pointerEvents={active ? 'auto' : 'none'}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
    >
      {children}
      <Animated.View
        style={[styles.mark, styles.markLeft, { backgroundColor: palette.green }, rightMark]}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Mark {...right} />
      </Animated.View>
      <Animated.View
        style={[styles.mark, styles.markRight, { backgroundColor: palette.coral }, leftMark]}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Mark {...left} />
      </Animated.View>
    </Animated.View>
  );
}

function Mark({ label, icon }: { label: string; icon: IconName }) {
  return (
    <View style={styles.markContent}>
      <Icon name={icon} size={22} />
      <Text style={type.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  under: { position: 'absolute', left: 0, right: 0, top: 0 },
  mark: { position: 'absolute', top: spacing.xl, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.pill },
  // A marca aparece do lado oposto ao do gesto, que é o que continua visível.
  markLeft: { left: spacing.lg, transform: [{ rotate: '-8deg' }] },
  markRight: { right: spacing.lg, transform: [{ rotate: '8deg' }] },
  markContent: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
