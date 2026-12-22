import { useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { useCampaign } from '@/api/queries';
import { Screen } from '@/components/Screen';
import { ShareCard } from '@/components/ShareCard';
import { useTray } from '@/components/Tray';
import { Button, ErrorState, Loading } from '@/components/ui';
import { dayMonth, formatKg, fullDate, plural, todayIso } from '@/lib/domain';
import { shareView } from '@/lib/share';

export default function PostcardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: campaign, error, isPending, refetch } = useCampaign(id);
  const card = useRef<ComponentRef<typeof View>>(null);
  const tray = useTray();
  const [busy, setBusy] = useState(false);

  if (!campaign) return <Screen title="O teu postal" leading="close">{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;

  async function share() {
    setBusy(true);
    try {
      await shareView(card);
    } catch (e) {
      tray.error(e);
    } finally {
      setBusy(false);
    }
  }

  const day = campaign.endDate;
  return (
    <Screen title="O teu postal" leading="close" contentStyle={{ justifyContent: 'center' }} footer={<Button title="Partilhar ou guardar imagem" icon="share-2" onPress={() => void share()} loading={busy} />}>
      <ShareCard
        ref={card}
        intro={day === todayIso() ? 'Hoje tirámos' : `A ${dayMonth(day)}, tirámos`}
        value={formatKg(Number(campaign.metrics.totalImpactWeightKg))}
        text={`de lixo da ${campaign.beaches[0]?.name ?? 'praia'}`}
        detail={`${plural(campaign.metrics.attendedCount, 'pessoa', 'pessoas')}, ${fullDate(day)}`}
      />
    </Screen>
  );
}
