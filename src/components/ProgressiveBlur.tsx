import MaskedView from '@react-native-masked-view/masked-view';
import { BlurView } from 'expo-blur';
import type { ComponentType, ReactElement } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

// Os tipos do pacote ainda não acompanham esta versão do React Native.
const Masked = MaskedView as unknown as ComponentType<ViewProps & { maskElement: ReactElement }>;

// Desfoque que cresce de cima para baixo: nítido no topo, desfocado e mais claro junto ao fundo do ecrã.
export function ProgressiveBlur({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style} pointerEvents="none">
      {/* No Android o desfoque exige registar o conteúdo que fica por trás: aí fica só o branco a esbater. */}
      {Platform.OS === 'ios' ? (
        <Masked style={StyleSheet.absoluteFill} maskElement={<View style={[StyleSheet.absoluteFill, styles.mask]} />}>
          <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
        </Masked>
      ) : null}
      <View style={[StyleSheet.absoluteFill, Platform.OS === 'ios' ? styles.veil : styles.solid]} />
    </View>
  );
}

const styles = StyleSheet.create({
  mask: { backgroundImage: 'linear-gradient(rgba(0, 0, 0, 0), rgba(0, 0, 0, 1) 70%)' },
  veil: { backgroundImage: 'linear-gradient(rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.7))' },
  solid: { backgroundImage: 'linear-gradient(rgba(255, 255, 255, 0), rgba(255, 255, 255, 1) 70%)' },
});
