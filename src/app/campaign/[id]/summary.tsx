import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import type { CampaignDetails } from '@/api/types';
import { StripeChart } from '@/components/Awning';
import { ManagedCampaign } from '@/components/ManagedCampaign';
import { Screen } from '@/components/Screen';
import { ShareCard } from '@/components/ShareCard';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Button, Card, Row } from '@/components/ui';
import { durationHours, formatKg, fullDate, hoursLabel, plural } from '@/lib/domain';
import { shareView } from '@/lib/share';
import { palette, radius, spacing, type } from '@/lib/theme';
import { formatNumber, wasteStripes } from '@/lib/waste';

export default function SummaryScreen() {
  return <ManagedCampaign title="Resumo da limpeza">{(campaign) => <Summary campaign={campaign} />}</ManagedCampaign>;
}

function Summary({ campaign }: { campaign: CampaignDetails }) {
  const tray = useTray();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [sharing, setSharing] = useState(false);
  const { metrics } = campaign;
  const kg = Number(metrics.totalImpactWeightKg);
  const people = metrics.attendedCount;
  const each = durationHours(campaign);

  async function share() {
    setSharing(true);
    try {
      await shareView(card);
    } catch (e) {
      tray.error(e);
    } finally {
      setSharing(false);
    }
  }

  return (
    <Screen
      title="Resumo da limpeza"
      subtitle={`${campaign.title}, ${fullDate(campaign.startDate)}, ${hoursLabel(campaign).toLowerCase()}`}
      contentStyle={{ gap: spacing.md }}
      footer={kg > 0 ? <Button title="Partilhar resumo" icon="share-2" onPress={() => void share()} loading={sharing} /> : <Button title="Registar resíduos" onPress={() => router.push(`/campaign/${campaign.id}/collect`)} />}
    >
      <Card style={{ borderRadius: radius.card, padding: 0, overflow: 'hidden' }}>
        <Text style={[type.heading, { padding: spacing.lg }]}>{kg > 0 ? `${formatKg(kg)} recolhidos` : 'Ainda sem pesos'}</Text>
        {kg > 0 ? <StripeChart stripes={wasteStripes(metrics.wasteByType)} height={260} style={{ marginHorizontal: spacing.lg, marginBottom: spacing.lg }} /> : null}
      </Card>
      <Card style={{ borderRadius: radius.card, paddingVertical: spacing.sm }}>
        <Row icon="users" color={palette.sky} title={`${people} de ${plural(metrics.registrationsCount, 'inscrito', 'inscritos')} ${people === 1 ? 'apareceu' : 'apareceram'}`} detail="Ver a lista de presenças" onPress={() => router.push(`/campaign/${campaign.id}/people`)} />
        <Row icon="clock" color={palette.sun} title={`${formatNumber(people * each)} horas de voluntariado`} detail={`${plural(people, 'pessoa', 'pessoas')}, ${formatNumber(each)} ${each === 1 ? 'hora' : 'horas'} cada`} />
      </Card>
      <Button title="Ver a campanha" variant="secondary" onPress={() => router.dismissTo(`/campaign/${campaign.id}`)} />
      <View style={{ position: 'absolute', left: -1000 }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ShareCard ref={card} intro="Tirámos" value={formatKg(kg)} text={`de lixo da ${campaign.beaches[0]?.name ?? 'praia'}`} detail={`${plural(people, 'pessoa', 'pessoas')}, ${fullDate(campaign.startDate)}`} />
      </View>
    </Screen>
  );
}
