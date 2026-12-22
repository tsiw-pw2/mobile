import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { SPRING_SNAPPY } from '@/lib/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style' | 'children' | 'onPressIn' | 'onPressOut'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  pressedScale?: number;
};

// Pressable que encolhe com uma mola enquanto o dedo está em cima.
export function PressableScale({ children, style, pressedScale = 0.96, ...props }: Props) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      {...props}
      onPressIn={() => scale.set(withSpring(pressedScale, SPRING_SNAPPY))}
      onPressOut={() => scale.set(withSpring(1, SPRING_SNAPPY))}
      style={[style, animated]}
    >
      {children}
    </AnimatedPressable>
  );
}
