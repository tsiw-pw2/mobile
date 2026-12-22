import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { palette } from '@/lib/theme';

export type Mood = 'happy' | 'neutral' | 'sad';

const MOUTHS: Record<Mood, string> = {
  happy: 'M0 0C2 6 10 6 12 0',
  neutral: 'M0 1H12',
  sad: 'M0 3.75C2 -1.25 10 -1.25 12 3.75',
};

// Uma risca do toldo com cara, desenhada a partir do canto superior esquerdo.
export function Face({ color, height, mood = 'happy' }: { color: string; height: number; mood?: Mood }) {
  const eyes = height - 34;
  return (
    <>
      <Path d={`M0 0H40V${height - 20}A20 20 0 0 1 0 ${height - 20}Z`} fill={color} />
      <Ellipse cx={12} cy={eyes} rx={2} ry={3} fill={palette.neutral900} />
      <Ellipse cx={24} cy={eyes} rx={2} ry={3} fill={palette.neutral900} />
      <Path d={MOUTHS[mood]} transform={`translate(12 ${eyes + 11})`} stroke={palette.neutral900} strokeWidth={2} strokeLinecap="round" fill="none" />
    </>
  );
}

type Props = { size?: number; mood?: Mood; stripes?: [string, string, string] };

// A mascote: três riscas de toldo. `size` é a largura.
export function Mascot({ size = 120, mood = 'happy', stripes = [palette.sky, palette.sand, palette.coral] }: Props) {
  return (
    <Svg width={size} height={size * 0.8} viewBox="0 0 120 96" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {stripes.map((color, i) => (
        <G key={i} x={i * 40}>
          <Face color={color} height={i === 1 ? 96 : 72} mood={mood} />
        </G>
      ))}
    </Svg>
  );
}
