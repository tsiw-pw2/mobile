import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, RefreshControl, StyleSheet, View } from 'react-native';
import { keys, useCampaign, useDeleteCampaign, usePatchRegistration, useUpdateCampaign } from '@/api/queries';
import type { CampaignDetails, CampaignStatusKey } from '@/api/types';
import { CampaignRows, EnrolledProgress, toPublicCampaign } from '@/components/CampaignInfo';
import { CampaignTabs, type CampaignTab } from '@/components/CampaignTabs';
import { EnrollAction } from '@/components/EnrollAction';
import { goBack, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Badge, Button, Card, Chip, ErrorState, Loading, OfflineNotice, Row, SectionTitle } from '@/components/ui';
import { WasteBars } from '@/components/WasteBars';
import { useAuth } from '@/context/AuthContext';
import { usePullToRefresh, useRefreshOnFocus } from '@/hooks/useRefresh';
import { CAMPAIGN_STATUSES, campaignHasEnded, campaignHasStarted, formatKg, plural, statusInfo } from '@/lib/domain';
import { openDirections } from '@/lib/share';
import { colors, palette, spacing, type } from '@/lib/theme';

type Params = { id: string; failed?: string; tab?: CampaignTab };

export default function CampaignScreen() {
  const { id, failed, tab } = useLocalSearchParams<Params>();
  const client = useQueryClient();
  const tray = useTray();
  const { profile } = useAuth();
  const { data: campaign, error, isPending, refetch } = useCampaign(id);
  // A chave do detalhe inclui os separadores: atualizam em conjunto.
  const { refreshing, onRefresh } = usePullToRefresh(() => client.invalidateQueries({ queryKey: keys.campaign(id) }));
  useRefreshOnFocus(keys.campaign(id));

  if (!campaign) return <Screen title="Limpeza">{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;

  const shown = toPublicCampaign(campaign);
  const status = statusInfo(campaign.editStatus);
  const organizes = campaign.organizer?.id === profile?.id;
  const registration = campaign.viewerRegistration;
  const registered = registration != null && registration.status !== 2;
  const over = campaignHasEnded(campaign);
  const cancelled = campaign.editStatus === 'cancelada';
  const kg = Number(campaign.metrics.totalImpactWeightKg);
  const [beach] = campaign.beaches;

  return (
    <Screen
      title={campaign.title}
      subtitle={campaign.organizer ? `Organizada por ${organizes ? 'ti' : (campaign.organizer.entityName ?? campaign.organizer.name)}` : null}
      right={<Badge label={status.label} tone={status.tone} style={{ alignSelf: 'center' }} />}
      contentStyle={{ gap: spacing.md }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      form
    >
      <OfflineNotice />
      <EnrolledProgress campaign={shown} />
      <Card>
        <CampaignRows campaign={shown} withKit />
      </Card>
      {beach && !over && !cancelled ? <Button title="Como chegar" icon="navigation" variant="secondary" onPress={() => void openDirections(beach)} /> : null}

      {campaign.permissions.manage ? <ManagerActions campaign={campaign} over={over} /> : null}

      {organizes ? null : registered ? (
        <MyRegistration campaign={campaign} registrationId={registration.id} over={over} />
      ) : over ? null : (
        <EnrollAction campaign={shown} registered={false} failedAfterSignUp={failed === '1'} onEnrollFailed={() => void refetch()} />
      )}

      {campaign.permissions.recordWaste && !campaign.permissions.manage ? (
        <Button title="Registar resíduos" icon="package" variant="secondary" onPress={() => router.push(`/campaign/${id}/collect`)} />
      ) : null}

      {campaign.description && campaign.description !== campaign.meetingLocation ? (
        <View>
          <SectionTitle>Sobre a campanha</SectionTitle>
          <Text style={[type.body, { color: colors.textSoft }]}>{campaign.description}</Text>
        </View>
      ) : null}

      {campaign.organizer?.entityEmail && !organizes ? (
        <Card>
          <Row icon="mail" title="Falar com quem organiza" detail={campaign.organizer.entityEmail} onPress={() => void Linking.openURL(`mailto:${campaign.organizer?.entityEmail}`).catch(() => tray.warn({ title: 'Não foi possível abrir o email', message: 'Copia o endereço e escreve a partir da tua app de email.' }))} />
        </Card>
      ) : null}

      {kg > 0 ? (
        <View>
          <SectionTitle right={<Text style={type.label}>{`${plural(campaign.metrics.wasteCollectionsCount, 'recolha', 'recolhas')}, ${formatKg(kg)}`}</Text>}>Recolhido</SectionTitle>
          <WasteBars rows={campaign.metrics.wasteByType} />
        </View>
      ) : null}

      <CampaignTabs campaign={campaign} initial={tab} />
      {campaign.permissions.manage ? <ManageCampaign campaign={campaign} /> : null}
    </Screen>
  );
}

// Quem está inscrito: bilhete ou resultado, e a saída.
function MyRegistration({ campaign, registrationId, over }: { campaign: CampaignDetails; registrationId: string; over: boolean }) {
  const tray = useTray();
  const patch = usePatchRegistration();

  function cancel() {
    void tray.ask({
      title: 'Cancelar a inscrição?',
      message: 'A tua vaga fica livre para outra pessoa.',
      confirmLabel: 'Cancelar inscrição',
      destructive: true,
      run: async () => {
        await patch.mutateAsync({ campaignId: campaign.id, registrationId, body: { status: 2 } });
        return { title: 'Inscrição cancelada' };
      },
    });
  }

  if (campaign.editStatus === 'cancelada') return null;
  if (over) return <Button title="Ver o que fizemos" onPress={() => router.push(`/campaign/${campaign.id}/result`)} />;
  return (
    <View style={{ gap: spacing.sm }}>
      <Button title="O meu QR" icon="qr-code" onPress={() => router.push({ pathname: '/presence', params: { campaign: campaign.id, mode: 'show' } })} />
      {campaign.viewerRegistration?.attendance ? null : <Button title="Cancelar inscrição" variant="ghost" onPress={cancel} />}
    </View>
  );
}

function ManagerActions({ campaign, over }: { campaign: CampaignDetails; over: boolean }) {
  const { id, metrics } = campaign;
  const started = campaignHasStarted(campaign);
  const cancelled = campaign.editStatus === 'cancelada';
  return (
    <Card style={{ paddingVertical: spacing.sm }}>
      {cancelled ? null : over ? (
        <Row icon="chart-column" color={palette.green} title="Resumo" detail="Resultado, presenças e horas" onPress={() => router.push(`/campaign/${id}/summary`)} />
      ) : (
        <Row icon="qr-code" color={palette.sky} title="Painel do dia" detail="Receber as pessoas e pesar" onPress={() => router.push(`/campaign/${id}/day`)} />
      )}
      {started && over && !cancelled ? <Row icon="package" color={palette.sun} title="Registar resíduos" onPress={() => router.push(`/campaign/${id}/collect`)} /> : null}
      <Row
        icon="users"
        color={palette.coral}
        title="Pessoas"
        detail={metrics.pendingRegistrationsCount > 0 ? `${metrics.pendingRegistrationsCount} à espera da tua confirmação` : null}
        onPress={() => router.push(`/campaign/${id}/people`)}
      />
      <Row icon="pencil" title="Editar limpeza" onPress={() => router.push(`/campaign/${id}/edit`)} />
    </Card>
  );
}

// Estado, cancelar e eliminar: em último, longe do que se usa no dia.
function ManageCampaign({ campaign }: { campaign: CampaignDetails }) {
  const tray = useTray();
  const update = useUpdateCampaign();
  const remove = useDeleteCampaign();

  function changeStatus(status: CampaignStatusKey) {
    if (status === campaign.editStatus) return;
    const { label } = statusInfo(status);
    const cancelling = status === 'cancelada';
    void tray.ask({
      title: cancelling ? 'Cancelar a limpeza?' : `Passar a «${label}»?`,
      message: cancelling ? 'Sai do mapa e quem está inscrito vê o aviso quando abre a app. Os dados ficam guardados.' : undefined,
      confirmLabel: cancelling ? 'Cancelar limpeza' : 'Mudar estado',
      destructive: cancelling,
      run: async () => {
        await update.mutateAsync({ campaign, changes: { status } });
        return { title: cancelling ? 'Limpeza cancelada' : 'Estado mudado' };
      },
    });
  }

  async function deleteCampaign() {
    const deleted = await tray.ask({
      title: 'Eliminar a limpeza?',
      message: 'Não se pode desfazer.',
      confirmLabel: 'Eliminar',
      destructive: true,
      run: async () => {
        await remove.mutateAsync(campaign.id);
        return { title: 'Limpeza eliminada' };
      },
    });
    if (deleted) goBack();
  }

  return (
    <View>
      {/* Depois de concluída, a limpeza já não muda de estado. */}
      {campaign.editStatus === 'concluida' ? null : (
        <>
          <SectionTitle>Estado</SectionTitle>
          <View style={styles.chips}>
            {CAMPAIGN_STATUSES.map((s) => (
              <Chip key={s.key} label={s.label} selected={campaign.editStatus === s.key} onPress={() => changeStatus(s.key)} />
            ))}
          </View>
        </>
      )}
      {campaign.permissions.remove ? <Button title="Eliminar limpeza" variant="danger" onPress={() => void deleteCampaign()} style={{ marginTop: spacing.xl }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } });
