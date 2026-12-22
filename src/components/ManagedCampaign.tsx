import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { useCampaign } from '@/api/queries';
import type { CampaignDetails } from '@/api/types';
import { Screen } from '@/components/Screen';
import { EmptyState, ErrorState, Loading } from '@/components/ui';

const POLL_MS = 10_000;

type Props = {
  children: (campaign: CampaignDetails) => ReactNode;
  // No dia da limpeza, com várias pessoas a registar ao mesmo tempo.
  live?: boolean;
};

// Carrega a campanha da rota e só mostra o ecrã a quem a pode gerir. A API volta a confirmar em cada pedido.
export function ManagedCampaign({ children, live }: Props) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: campaign, error, isPending, refetch } = useCampaign(id, live ? { refetchInterval: () => POLL_MS } : {});
  if (campaign?.permissions.manage) return children(campaign);
  return (
    <Screen>
      {isPending ? (
        <Loading />
      ) : campaign ? (
        <EmptyState title="Não organizas esta limpeza" message="Só quem a organiza ou administra pode ver esta página." />
      ) : (
        <ErrorState error={error} onRetry={() => void refetch()} />
      )}
    </Screen>
  );
}
