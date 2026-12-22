import { View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';
import { Face } from '@/components/Mascot';
import { Text } from '@/components/Text';
import { palette, spacing, type } from '@/lib/theme';

const FACES = [palette.coral, palette.sand, palette.green, palette.sun, palette.white];
const PER_ROW = 7;
const MAX_FACES = 35;

// Uma cara por pessoa, com a tua assinalada.
export function FaceGrid({ count, width, withYou }: { count: number; width: number; withYou: boolean }) {
  const shown = Math.min(count, MAX_FACES);
  const you = withYou ? Math.floor(shown * 0.6) : -1;
  const cell = width / PER_ROW;
  const rows = Math.ceil(shown / PER_ROW);
  const scale = (cell - 4) / 40;
  return (
    <View>
      <Svg width={width} height={rows * 88 * scale}>
        {Array.from({ length: shown }, (_, i) => {
          const column = i % PER_ROW;
          const row = Math.floor(i / PER_ROW);
          return (
            <G key={i} transform={`translate(${column * cell} ${row * 88 * scale}) scale(${scale})`}>
              <Face color={FACES[(i + row) % FACES.length]} height={column % 2 ? 72 : 62} />
              {i === you ? <Rect x={-1} y={2} width={42} height={18} rx={9} fill={palette.neutral900} /> : null}
            </G>
          );
        })}
      </Svg>
      {you >= 0 ? (
        <Text
          style={[type.caption, { position: 'absolute', color: palette.white, textAlign: 'center', width: 40 * scale, left: (you % PER_ROW) * cell, top: Math.floor(you / PER_ROW) * 88 * scale + 11 * scale - 8 }]}
        >
          Tu
        </Text>
      ) : null}
      {count > shown ? <Text style={[type.bodyMedium, { marginTop: spacing.sm }]}>e mais {count - shown}</Text> : null}
    </View>
  );
}

const BOTTLES_PER_ROW = 8;
const MAX_BOTTLES = 56;

export function BottleGrid({ count, width, height }: { count: number; width: number; height: number }) {
  const shown = Math.min(count, MAX_BOTTLES);
  const rows = Math.ceil(shown / BOTTLES_PER_ROW);
  const cell = width / BOTTLES_PER_ROW;
  const rowHeight = Math.min(height / rows, 64);
  const scale = Math.min(rowHeight / 60, (cell - 8) / 20);
  return (
    <Svg width={width} height={rows * rowHeight}>
      {Array.from({ length: shown }, (_, i) => (
        <G key={i} transform={`translate(${(i % BOTTLES_PER_ROW) * cell + (cell - 20 * scale) / 2} ${Math.floor(i / BOTTLES_PER_ROW) * rowHeight}) scale(${scale})`}>
          <Rect x={5} y={0} width={10} height={6} rx={2} fill={palette.coral} />
          <Path d="M7 6H13V11C13 14 20 15 20 21V48A5 5 0 0 1 15 53H5A5 5 0 0 1 0 48V21C0 15 7 14 7 11Z" fill={palette.sky} />
          <Rect x={0} y={27} width={20} height={12} fill={palette.white} />
        </G>
      ))}
    </Svg>
  );
}
