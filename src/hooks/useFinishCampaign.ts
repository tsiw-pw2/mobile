import { router } from 'expo-router';
import { useUpdateCampaign } from '@/api/queries';
import type { CampaignDetails } from '@/api/types';
import { useTray } from '@/components/Tray';
import { useDone } from '@/hooks/useDone';

// Dar a limpeza por terminada, com aviso se ainda não houver pesos.
export function useFinishCampaign(campaign: CampaignDetails, pendingKg = 0) {
  const tray = useTray();
  const update = useUpdateCampaign();
  const { done, finish: confirmDone } = useDone();
  const complete = () => update.mutateAsync({ campaign, changes: { status: 'concluida' } });
  const seeSummary = () => router.replace(`/campaign/${campaign.id}/summary`);

  async function finish() {
    try {
      await complete();
      confirmDone('Limpeza terminada', seeSummary);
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
        run: async () => {
          await complete();
          return { title: 'Limpeza terminada' };
        },
      });
      if (confirmed) seeSummary();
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

  return { ask, busy: update.isPending, done };
}
