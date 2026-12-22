import { usePendingCollections } from '@/api/queries';
import { useAuth } from '@/context/AuthContext';

// Pesos desta campanha ainda guardados no telemóvel. Os recusados não contam para o total.
export function usePendingWeights(campaignId: string) {
  const userId = useAuth().profile?.id ?? '';
  const items = usePendingCollections(userId).data?.filter((item) => item.campaignId === campaignId) ?? [];
  const waiting = items.filter((item) => !item.error);
  return { items, waiting, kg: waiting.reduce((sum, item) => sum + item.actualWeightKg, 0) };
}
