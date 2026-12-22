import { router } from 'expo-router';
import { useUpdateCampaign } from '@/api/queries';
import type { CampaignDetails } from '@/api/types';
import { useTray } from '@/components/Tray';

// Dar a limpeza por terminada, com aviso se ainda não houver pesos.
export function useFinishCampaign(campaign: CampaignDetails, pendingKg = 0) {
  const tray = useTray();
  const update = useUpdateCampaign();

  async function finish() {
    try {
      await update.mutateAsync({ campaign, changes: { status: 'concluida' } });
      router.replace(`/campaign/${campaign.id}/summary`);
    } catch (e) {
      tray.error(e);
    }
  }

  async function ask() {
    if (Number(campaign.metrics.totalImpactWeightKg) + pendingKg > 0) {
      const confirmed = await tray.ask({
        title: 'Terminar a limpeza?',
        message: 'As pessoas passam a ver o resultado. Ainda podes acertar presenças e pesos depois.',
        confirmLabel: 'Terminar',
      });
      if (confirmed) await finish();
      return;
    }
    const register = await tray.ask({
      title: 'Terminar sem registar resíduos?',
      message: 'Ainda podes registá-los depois, na página da campanha.',
      confirmLabel: 'Registar agora',
      other: { label: 'Terminar mesmo assim', onPress: () => void finish() },
    });
    if (register) router.navigate(`/campaign/${campaign.id}/collect`);
  }

  return { ask, busy: update.isPending };
}
