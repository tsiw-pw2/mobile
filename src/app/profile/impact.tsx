import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ImpactView } from '@/components/ImpactView';

// O mesmo Impacto, para organizadores e administradores, que não o têm na barra.
export default function MyImpactScreen() {
  return <ImpactView leading="back" bottomSpace={useSafeAreaInsets().bottom} />;
}
