import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Text } from '@/components/Text';
import {
  keys,
  useCampaign,
  useDeleteCampaign,
  useEnroll,
  usePatchRegistration,
  useUpdateCampaign,
} from '@/api/queries';
import type { CampaignStatusKey } from '@/api/types';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { CampaignTabs } from '@/components/CampaignTabs';
import { useTray } from '@/components/Tray';
import { Badge, Button, Card, Chip, ErrorState, InfoRow, Loading, OfflineNotice, SectionTitle } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { usePullToRefresh, useRefreshOnFocus } from '@/hooks/useRefresh';
import {
  CAMPAIGN_STATUSES,
  campaignBlockMessage,
  enrollmentBlockMessage,
  formatDate,
  formatKg,
  registrationStatusTone,
  registrationStatusLabel,
  statusInfo,
  vacanciesLabel,
} from '@/lib/domain';
import { colors, palette, radius, shadows, spacing } from '@/lib/theme';

export default function CampaignScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const tray = useTray();
  const client = useQueryClient();
  const { data: campaign, error, isPending, refetch } = useCampaign(id);
  const enroll = useEnroll();
  const patchRegistration = usePatchRegistration();
  const updateCampaign = useUpdateCampaign();
  const deleteCampaign = useDeleteCampaign();
  // A chave do detalhe inclui os separadores: atualizam em conjunto.
  const { refreshing, onRefresh } = usePullToRefresh(() => client.invalidateQueries({ queryKey: keys.campaign(id) }));
  useRefreshOnFocus(keys.campaign(id));

  if (isPending) return <Loading />;
  if (!campaign) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const isOrganizer = campaign.organizer?.id === profile?.id;
  const { permissions } = campaign;
  const reg = campaign.viewerRegistration;
  const hasActiveRegistration = reg != null && reg.status !== 2;
  const status = statusInfo(campaign.editStatus);
  const campaignBlock = campaignBlockMessage(campaign);
  const profileBlock = enrollmentBlockMessage(profile);
  const canEnroll = !isOrganizer && !hasActiveRegistration && !campaignBlock && !profileBlock;

  async function handleEnroll() {
    try {
      const registration = await enroll.mutateAsync(campaign!.id);
      void tray.success({
        title: 'Inscrição feita',
        message: registration.status === 1 ? 'Estás inscrito nesta campanha.' : 'O organizador vai confirmar a tua inscrição.',
      });
    } catch (e) {
      tray.error(e);
      // A última vaga pode ter sido ocupada entretanto.
      void refetch();
    }
  }

  function handleCancelRegistration() {
    if (!reg) return;
    void tray.ask({
      title: 'Cancelar inscrição?',
      message: 'Deixas de contar para esta campanha.',
      icon: 'close-circle-outline',
      confirmLabel: 'Cancelar inscrição',
      destructive: true,
      run: async () => {
        await patchRegistration.mutateAsync({ campaignId: campaign!.id, registrationId: reg.id, body: { status: 2 } });
        return { title: 'Inscrição cancelada' };
      },
    });
  }

  function handleStatusChange(next: CampaignStatusKey) {
    if (next === campaign!.editStatus) return;
    if (next === 'cancelada') return handleCancelCampaign();
    const label = statusInfo(next).label;
    void tray.ask({
      title: 'Alterar estado?',
      message: `A campanha passa para «${label}».`,
      icon: 'swap-horizontal',
      confirmLabel: 'Alterar',
      run: async () => {
        await updateCampaign.mutateAsync({ campaign: campaign!, changes: { status: next } });
        return { title: 'Estado alterado', message: label };
      },
    });
  }

  function handleCancelCampaign() {
    void tray.ask({
      title: 'Cancelar campanha?',
      message: 'Deixa de aceitar inscrições e sai do mapa. Os dados ficam guardados e podes voltar a mudar o estado.',
      icon: 'close-circle-outline',
      confirmLabel: 'Cancelar campanha',
      destructive: true,
      run: async () => {
        await updateCampaign.mutateAsync({ campaign: campaign!, changes: { status: 'cancelada' } });
        return { title: 'Campanha cancelada' };
      },
    });
  }

  async function handleDelete() {
    const deleted = await tray.ask({
      title: 'Eliminar campanha?',
      message: 'Esta ação não pode ser desfeita.',
      icon: 'trash-outline',
      confirmLabel: 'Eliminar',
      destructive: true,
      run: async () => {
        await deleteCampaign.mutateAsync(campaign!.id);
        return { title: 'Campanha eliminada' };
      },
    });
    if (deleted) router.back();
  }

  const m = campaign.metrics;
  const dates =
    campaign.startDate === campaign.endDate
      ? formatDate(campaign.startDate)
      : `${formatDate(campaign.startDate)} – ${formatDate(campaign.endDate)}`;

  return (
    <KeyboardAwareScrollView
      bottomOffset={spacing.xl}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <OfflineNotice />
      <Badge label={status.label} tone={status.tone} />
      <Text style={styles.title}>{campaign.title}</Text>
      <InfoRow icon="calendar-outline" text={dates} />
      {campaign.meetingTime ? <InfoRow icon="time-outline" text={`Encontro às ${campaign.meetingTime.slice(0, 5)}`} /> : null}
      <InfoRow icon="flag-outline" text={campaign.meetingLocation} />
      {campaign.vacancies != null ? (
        <InfoRow icon="people-outline" text={vacanciesLabel(campaign.vacancies, campaign.metrics.registrationsCount)} />
      ) : null}
      {campaign.organizer ? <InfoRow icon="person-outline" text={`Organizado por ${campaign.organizer.name}`} /> : null}

      {campaign.description && campaign.description !== campaign.meetingLocation ? (
        <Text style={styles.description}>{campaign.description}</Text>
      ) : null}

      <View style={styles.metrics}>
        <Metric value={m.registrationsCount} label="Inscritos" />
        <Metric value={m.wasteCollectionsCount} label="Recolhas" />
        <Metric value={Number(m.totalImpactWeightKg) || 0} format={formatKg} label="Recolhido" />
      </View>

      {/* Participação do utilizador */}
      {!isOrganizer ? (
        <Card style={styles.actionCard}>
          {hasActiveRegistration && reg ? (
            <>
              <View style={styles.rowBetween}>
                <Text style={styles.actionTitle}>A tua inscrição</Text>
                <Badge label={registrationStatusLabel(reg.status)} tone={registrationStatusTone(reg.status)} />
              </View>
              {reg.status === 0 ? (
                <Text style={styles.muted}>Aguarda confirmação do organizador.</Text>
              ) : null}
              {reg.attendance ? <Text style={styles.muted}>Presença confirmada.</Text> : null}
              <Button
                title="Mostrar QR de presença"
                icon="qr-code-outline"
                onPress={() => router.push({ pathname: '/presence', params: { campaign: campaign.id, mode: 'show' } })}
                style={{ marginTop: spacing.md }}
              />
              <Button
                title="Cancelar inscrição"
                variant="danger"
                icon="close-circle-outline"
                onPress={handleCancelRegistration}
                style={{ marginTop: spacing.md }}
              />
            </>
          ) : canEnroll ? (
            <>
              <Text style={styles.actionTitle}>Queres participar?</Text>
              <Text style={styles.muted}>Inscreve-te e ajuda a limpar estas praias.</Text>
              <Button title="Inscrever-me" icon="hand-left-outline" onPress={handleEnroll} loading={enroll.isPending} style={{ marginTop: spacing.md }} />
            </>
          ) : (
            <>
              <Text style={styles.actionTitle}>Inscrições</Text>
              <Text style={styles.muted}>{campaignBlock ?? profileBlock}</Text>
              {!campaignBlock ? (
                <Button title="Completar perfil" variant="secondary" small onPress={() => router.push('/profile/edit')} style={{ marginTop: spacing.md }} />
              ) : null}
            </>
          )}
        </Card>
      ) : null}

      {permissions.manage ? (
        <Button
          title="Validar presenças (ler QR)"
          icon="scan-outline"
          onPress={() => router.push({ pathname: '/presence', params: { mode: 'scan' } })}
          style={{ marginTop: spacing.md }}
        />
      ) : null}

      {permissions.manage ? (
        <Button
          title="Registar recolha de resíduos"
          icon="trash-bin-outline"
          variant="secondary"
          onPress={() => router.push(`/campaign/${campaign.id}/collect`)}
          style={{ marginTop: spacing.md }}
        />
      ) : null}

      {/* Gestão (organizador / admin) */}
      {permissions.manage ? (
        <>
          <SectionTitle>Gerir campanha</SectionTitle>
          <Text style={styles.muted}>Estado</Text>
          <View style={styles.statusChips}>
            {CAMPAIGN_STATUSES.map((s) => (
              <Chip key={s.key} label={s.label} selected={campaign.editStatus === s.key} onPress={() => handleStatusChange(s.key)} />
            ))}
          </View>
          {m.pendingRegistrationsCount > 0 ? (
            <Text style={[styles.muted, { marginTop: spacing.sm }]}>
              {m.pendingRegistrationsCount} inscrição(ões) pendente(s) — vê o separador «Inscrições».
            </Text>
          ) : null}
          <View style={styles.manageActions}>
            <Button title="Editar campanha" variant="secondary" icon="create-outline" small onPress={() => router.push(`/campaign/${campaign.id}/edit`)} />
            {campaign.editStatus !== 'cancelada' && campaign.editStatus !== 'concluida' ? (
              <Button title="Cancelar campanha" variant="secondary" icon="close-circle-outline" small onPress={handleCancelCampaign} />
            ) : null}
            {permissions.remove ? (
              <Button title="Eliminar campanha" variant="danger" icon="trash-outline" small onPress={handleDelete} />
            ) : null}
          </View>
        </>
      ) : null}

      {m.wasteByType.length > 0 ? (
        <>
          <SectionTitle>Resíduos por tipo</SectionTitle>
          <Card>
            {m.wasteByType.map((row) => (
              <View key={row.typeName} style={styles.wasteRow}>
                <Text style={styles.wasteName}>{row.typeName}</Text>
                <Text style={styles.muted}>
                  {row.units} un. · {formatKg(row.weightKg)}
                </Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <CampaignTabs campaign={campaign} />
    </KeyboardAwareScrollView>
  );
}

function Metric({ value, label, format }: { value: number; label: string; format?: (n: number) => string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <AnimatedNumber value={value} format={format} style={styles.metricValue} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: 48 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '600', color: colors.text, marginTop: spacing.sm, marginBottom: spacing.xs },
  description: { fontSize: 15, color: colors.textSoft, lineHeight: 22, marginTop: spacing.md },
  metrics: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  metric: {
    flex: 1,
    backgroundColor: palette.white,
    borderRadius: radius.md,
    boxShadow: shadows.card,
    padding: spacing.md,
  },
  metricLabel: { fontSize: 12, lineHeight: 16, fontWeight: '500', color: palette.neutral500 },
  metricValue: { fontSize: 18, lineHeight: 26, fontWeight: '500', color: palette.neutral950, fontVariant: ['tabular-nums'] },
  actionCard: { marginTop: spacing.lg },
  actionTitle: { fontSize: 16, fontWeight: '600', color: colors.text, marginBottom: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  muted: { color: colors.textSoft, fontSize: 14 },
  statusChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  manageActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  wasteRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  wasteName: { fontWeight: '600', color: colors.text },
});
