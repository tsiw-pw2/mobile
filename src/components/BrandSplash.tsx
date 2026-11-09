import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Text } from '@/components/Text';

const LOGO = require('../../assets/splash-icon.png');

// Cores da cena de praia. SKY_TOP tem de ser igual ao `backgroundColor` do expo-splash-screen no app.json,
// para a passagem do splash nativo para este ser invisível.
const SKY_TOP = '#7DD3FC';
const SKY_BOTTOM = '#E0F2FE';
const SEA_FAR = '#0EA5E9';
const SEA_NEAR = '#0284C7';
const FOAM = '#F0F9FF';
const SAND = '#F6DDA6';
const SAND_DARK = '#E9C987';
const SUN = '#FDE68A';
// Mesmo tamanho que `imageWidth` no app.json.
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

// Splash da marca: céu, sol, mar com ondas e areia, com o logótipo ao centro (como o splash nativo).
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
      {/* Céu e sol */}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={SKY_TOP} />
            <Stop offset="0.65" stopColor={SKY_BOTTOM} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={height} fill="url(#sky)" />
        <Circle cx={width * 0.8} cy={height * 0.16} r={48} fill="#FFFFFF" opacity={0.35} />
        <Circle cx={width * 0.8} cy={height * 0.16} r={32} fill={SUN} />
      </Svg>

      {/* Mar (três camadas de ondas) e areia com espuma na rebentação */}
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: sceneY }] }]} pointerEvents="none">
        <Wave width={width} height={height} top={seaTop} amp={8} wl={160} color={SEA_FAR} opacity={0.55} duration={7000} reverse />
        <Wave width={width} height={height} top={seaTop + 18} amp={10} wl={220} color={SEA_FAR} duration={5200} />
        <Wave width={width} height={height} top={seaTop + 46} amp={9} wl={180} color={SEA_NEAR} duration={4200} reverse />
        <Wave width={width} height={height} top={sandTop - 6} amp={7} wl={140} color={FOAM} opacity={0.9} duration={3600} />
        <Wave width={width} height={height} top={sandTop} amp={6} wl={260} color={SAND} duration={9000} reverse />
        <View style={[styles.sandShade, { top: sandTop + 40, width }]} />
      </Animated.View>

      {/* Logótipo (mesma posição e tamanho do splash nativo) e nome */}
      <Animated.View style={[styles.center, { transform: [{ translateY: logoY }] }]}>
        <Image source={LOGO} style={styles.logo} onLoadEnd={onShown} accessibilityIgnoresInvertColors />
      </Animated.View>
      <Animated.View style={[styles.titleWrap, { top: height / 2 + LOGO_SIZE / 2 + 16, opacity: titleOpacity }]}>
        <Text style={styles.title}>Mariva</Text>
        <Text style={styles.subtitle}>Limpeza de praias</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { ...StyleSheet.absoluteFill, zIndex: 100, backgroundColor: SKY_TOP, overflow: 'hidden' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
  titleWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '700', color: '#0C4A6E', letterSpacing: -0.5 },
  subtitle: { fontSize: 15, lineHeight: 20, fontWeight: '500', color: '#0369A1', marginTop: 2 },
  sandShade: { position: 'absolute', left: 0, bottom: 0, backgroundColor: SAND_DARK, opacity: 0.35 },
});
