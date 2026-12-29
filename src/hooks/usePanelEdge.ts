import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, spacing } from '@/lib/theme';

// Margem de baixo dos painéis flutuantes, igual à dos lados. Nos ecrãs arredondados, os cantos de baixo acompanham
// a curva do telemóvel. No Android fica acima dos botões do sistema.
export function usePanelEdge() {
  const { bottom } = useSafeAreaInsets();
  const corner = Platform.OS !== 'android' && bottom > 0 ? radius.sheetBottom : radius.sheet;
  return {
    margin: Platform.OS === 'android' ? bottom + spacing.sm : spacing.sm,
    corners: { borderBottomLeftRadius: corner, borderBottomRightRadius: corner },
  };
}
