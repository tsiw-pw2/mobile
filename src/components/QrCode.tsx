import QRCode from 'qrcode';
import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { palette } from '@/lib/theme';

// QR code desenhado em SVG a partir da matriz gerada pelo pacote `qrcode` (sem dependências nativas).
export function QrCode({ value, size = 240 }: { value: string; size?: number }) {
  const { path, count } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const n = qr.modules.size;
    let d = '';
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (qr.modules.get(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
      }
    }
    return { path: d, count: n + 8 }; // 4 módulos de margem branca de cada lado
  }, [value]);

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${count} ${count}`} accessibilityLabel="Código QR de presença">
      <Rect x={0} y={0} width={count} height={count} fill={palette.white} />
      <Path d={path} fill={palette.neutral950} />
    </Svg>
  );
}
