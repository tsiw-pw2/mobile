import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useWasteItems } from '@/api/queries';
import type { CampaignDetails } from '@/api/types';
import { Icon, type IconName } from '@/components/Icon';
import { ManagedCampaign } from '@/components/ManagedCampaign';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Button, Card, EmptyState, Notice, OfflineNotice } from '@/components/ui';
import { useFinishCampaign } from '@/hooks/useFinishCampaign';
import { usePendingWeights } from '@/hooks/usePendingWeights';
import { campaignHasStarted, formatKg, hoursLabel, shortBeach, shortDay, todayIso } from '@/lib/domain';
import { palette, radius, spacing, type } from '@/lib/theme';

export default function DayScreen() {
  return <ManagedCampaign title="Painel do dia" live>{(campaign) => <Panel campaign={campaign} />}</ManagedCampaign>;
}

function Panel({ campaign }: { campaign: CampaignDetails }) {
  // O catálogo fica já no telemóvel, para o caso de faltar a rede na praia.
  useWasteItems();
  const pending = usePendingWeights(campaign.id);
  const finish = useFinishCampaign(campaign, pending.kg);
  const { metrics } = campaign;
  const beach = shortBeach(campaign.beaches[0]?.name ?? campaign.title);
  const today = todayIso();
  const isToday = campaign.startDate <= today && campaign.endDate >= today;
  const started = campaignHasStarted(campaign);
  const open = campaign.editStatus !== 'concluida';
  const id = campaign.id;

  // Pode ser cancelada noutro telemóvel com esta página aberta.
  if (campaign.editStatus === 'cancelada') {
    return (
      <Screen title="Painel do dia">
        <EmptyState title="Limpeza cancelada" message="Já não há nada para fazer neste dia." />
      </Screen>
    );
  }

  return (
    <Screen
      title="Painel do dia"
      subtitle={`${isToday ? 'É hoje' : shortDay(campaign.startDate)}, em ${beach}. ${hoursLabel(campaign)}, ${campaign.meetingLocation}`}
      contentStyle={{ gap: spacing.md }}
      footer={
        !open && !finish.busy && !finish.done ? (
          <Button title="Ver o resumo" onPress={() => router.push(`/campaign/${id}/summary`)} />
        ) : started ? (
          <Button title="Terminar a limpeza" onPress={() => void finish.ask()} loading={finish.busy} done={finish.done} />
        ) : null
      }
    >
      <OfflineNotice />
      <Tile color={palette.sky} icon="qr-code" title="Ler QR" value={`${metrics.attendedCount} de ${metrics.registrationsCount}`} text="já chegaram" onPress={() => router.push(`/campaign/${id}/checkin`)} />
      <Tile
        color={palette.sun}
        icon="package"
        title="Registar resíduos"
        value={formatKg(Number(metrics.totalImpactWeightKg) + pending.kg)}
        text={started ? 'até agora' : 'Podes registar quando a limpeza começar'}
        disabled={!started}
        onPress={() => router.push(`/campaign/${id}/collect`)}
      />
      {pending.items.length > 0 ? (
        <Notice icon="cloud-upload" tone="sun" onPress={() => router.push('/profile/pending')}>
          {pending.items.length === 1 ? '1 peso por enviar' : `${pending.items.length} pesos por enviar`}
        </Notice>
      ) : null}
      <Button title="Ver as pessoas" variant="secondary" onPress={() => router.push(`/campaign/${id}/people`)} />
    </Screen>
  );
}

type TileProps = { color: string; icon: IconName; title: string; value: string; text: string; onPress: () => void; disabled?: boolean };

function Tile({ color, icon, title, value, text, onPress, disabled }: TileProps) {
  return (
    <Card color={disabled ? palette.neutral100 : color} onPress={disabled ? undefined : onPress} label={`${title}. ${value} ${text}`} style={styles.tile}>
      <View style={styles.top}>
        <Text style={type.label}>{title}</Text>
        <View style={styles.icon}>
          <Icon name={icon} />
        </View>
      </View>
      <View>
        <Text style={type.number}>{value}</Text>
        <Text style={type.body}>{text}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  tile: { minHeight: 190, justifyContent: 'space-between', padding: 20, borderRadius: radius.card },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  icon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.white },
});
