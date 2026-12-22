import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Mascot } from '@/components/Mascot';
import { Text } from '@/components/Text';
import { palette, type } from '@/lib/theme';

// Tem de ser igual ao `backgroundColor` do expo-splash-screen no app.json, para a passagem não se notar.
const SKY = palette.sun;
const LOGO_SIZE = 120;

// Onda repetida (comprimento `wl`) com o dobro da largura do ecrã, para deslizar em loop sem cortes.
function wavePath(width: number, top: number, bottom: number, amp: number, wl: number) {
  let d = `M 0 ${top}`;
  for (let x = 0; x < width; x += wl) {
    d += ` Q ${x + wl / 4} ${top - amp} ${x + wl / 2} ${top} Q ${x + (3 * wl) / 4} ${top + amp} ${x + wl} ${top}`;
  }
  return `${d} L ${width} ${bottom} L 0 ${bottom} Z`;
}

function useLoop(duration: number) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [v, duration]);
  return v;
}

function Wave({ width, height, top, amp, wl, color, opacity = 1, duration, reverse }: {
  width: number; height: number; top: number; amp: number; wl: number; color: string; opacity?: number; duration: number; reverse?: boolean;
}) {
  const t = useLoop(duration);
  const translateX = t.interpolate({ inputRange: [0, 1], outputRange: reverse ? [-wl, 0] : [0, -wl] });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { width: width + wl, transform: [{ translateX }] }]} pointerEvents="none">
      <Svg width={width + wl} height={height}>
        <Path d={wavePath(width + wl, top, height, amp, wl)} fill={color} opacity={opacity} />
      </Svg>
    </Animated.View>
  );
}

// Splash da marca: sol, mar com ondas e areia, com a mascote ao centro.
// No Expo Go o splash nativo não aparece, por isso é este que se vê; nas builds segue-se ao nativo sem salto.
export function BrandSplash({ ready, onShown }: { ready: boolean; onShown?: () => void }) {
  const { width, height } = useWindowDimensions();
  const [visible, setVisible] = useState(true);
  const [minTimeDone, setMinTimeDone] = useState(false);
  const opacity = useState(() => new Animated.Value(1))[0];
  const scene = useState(() => new Animated.Value(0))[0];
  const bob = useLoop(2600);

  // Tempo mínimo para a cena se ver, mesmo quando a app carrega depressa.
  useEffect(() => {
    const id = setTimeout(() => setMinTimeDone(true), 1400);
    return () => clearTimeout(id);
  }, []);

  // O mar e a areia sobem a partir de baixo logo no início.
  useEffect(() => {
    Animated.timing(scene, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [scene]);

  const done = ready && minTimeDone;
  useEffect(() => {
    if (!done) return;
    Animated.timing(opacity, { toValue: 0, duration: 400, useNativeDriver: true }).start(() => setVisible(false));
  }, [done, opacity]);

  if (!visible) return null;

  // O mar começa abaixo do nome (que fica por baixo do logótipo centrado).
  const titleBottom = height / 2 + LOGO_SIZE / 2 + 16 + 64;
  const seaTop = Math.max(height * 0.68, titleBottom + 32);
  const sandTop = seaTop + Math.max(110, height * 0.15);
  const sceneY = scene.interpolate({ inputRange: [0, 1], outputRange: [height * 0.4, 0] });
  const logoY = bob.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -6, 0] });
  const titleOpacity = scene.interpolate({ inputRange: [0.4, 1], outputRange: [0, 1] });

  return (
    <Animated.View pointerEvents={done ? 'none' : 'auto'} style={[styles.container, { opacity }]}>
      {/* Sol */}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Circle cx={width * 0.8} cy={height * 0.16} r={36} fill={palette.sun100} />
      </Svg>

      {/* Mar (três camadas de ondas) e areia com espuma na rebentação */}
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: sceneY }] }]} pointerEvents="none">
        <Wave width={width} height={height} top={seaTop} amp={8} wl={160} color={palette.sky} opacity={0.5} duration={7000} reverse />
        <Wave width={width} height={height} top={seaTop + 18} amp={10} wl={220} color={palette.sky} duration={5200} />
        <Wave width={width} height={height} top={seaTop + 46} amp={9} wl={180} color={palette.sky} duration={4200} reverse />
        <Wave width={width} height={height} top={sandTop - 6} amp={7} wl={140} color={palette.white} duration={3600} />
        <Wave width={width} height={height} top={sandTop} amp={6} wl={260} color={palette.sand} duration={9000} reverse />
      </Animated.View>

      {/* Mascote e nome */}
      <Animated.View style={[styles.center, { transform: [{ translateY: logoY }] }]}>
        <View onLayout={onShown}>
          <Mascot size={LOGO_SIZE} />
        </View>
      </Animated.View>
      <Animated.View style={[styles.titleWrap, { top: height / 2 + LOGO_SIZE / 2 + 16, opacity: titleOpacity }]}>
        <Text style={styles.title}>Mariva</Text>
        <Text style={styles.subtitle}>Limpeza de praias</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { ...StyleSheet.absoluteFill, zIndex: 100, backgroundColor: SKY, overflow: 'hidden' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  titleWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  title: { ...type.title },
  subtitle: { ...type.body },
});
