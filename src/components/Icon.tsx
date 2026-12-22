import Svg, { Path } from 'react-native-svg';
import { iconPaths, type IconName } from '@/lib/icons';
import { colors } from '@/lib/theme';

export type { IconName };

// Decorativo: quem dá o nome ao leitor de ecrã é o botão ou o texto ao lado.
export function Icon({ name, size = 24, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={iconPaths[name]} stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
