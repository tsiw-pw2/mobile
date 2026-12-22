import { ImpactView } from '@/components/ImpactView';
import { useTabBarSpace } from '@/components/TabBar';

export default function ImpactScreen() {
  return <ImpactView leading="none" bottomSpace={useTabBarSpace()} />;
}
