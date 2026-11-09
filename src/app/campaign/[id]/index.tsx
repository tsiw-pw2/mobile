import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import * as api from '@/api/services';
import type { CampaignDetails, CampaignStatusKey } from '@/api/types';
import { CampaignTabs } from '@/components/CampaignTabs';
import { Badge, Button, Card, Chip, ErrorState, InfoRow, Loading, SectionTitle } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import {
  CAMPAIGN_STATUSES,
  ENROLLABLE_STATUSES,
  enrollmentBlockMessage,
  errorMessage,
  formatDate,
  formatKg,
  registrationStatusTone,
  registrationStatusLabel,
  roleOf,
  statusInfo,
} from '@/lib/domain';
import { colors, palette, radius, shadows, spacing } from '@/lib/theme';

function confirm(title: string, message: string, confirmLabel: string, destructive = false): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]);
  });
}

export default function CampaignScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const [campaign, setCampaign] = useState<CampaignDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (mode === 'refresh') setRefreshing(true);
      setError(null);
      try {
        setCampaign(await api.getCampaign(id));
        setReloadKey((k) => k + 1);
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id],
  );

  // Recarregar ao voltar a este ecrã (ex.: depois de registar uma recolha).
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (loading) return <Loading />;
  if (error || !campaign) return <ErrorState message={error ?? 'Campanha não encontrada.'} onRetry={() => load()} />;

  const role = roleOf(profile);
  const isOrganizer = campaign.organizer?.id === profile?.id;
  const isManager = role === 'admin' || isOrganizer;
  const reg = campaign.viewerRegistration;
  const hasActiveRegistration = reg != null && reg.status !== 2;
  const canRecord = role === 'admin' || isOrganizer || reg?.status === 1;
  const status = statusInfo(campaign.editStatus);
  const blockMessage = enrollmentBlockMessage(profile);
  const canEnroll =
    !isOrganizer && !hasActiveRegistration && ENROLLABLE_STATUSES.has(campaign.editStatus) && !blockMessage;

  async function run(action: () => Promise<unknown>, success?: string) {
    setBusy(true);
    try {
      await action();
      if (success) Alert.alert('Feito', success);
      await load();
    } catch (e) {
      Alert.alert('Erro', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleEnroll() {
    setBusy(true);
    try {
      const registration = await api.enroll(campaign!.id);
      Alert.alert(
        'Inscrição feita',
        registration.status === 1 ? 'Estás inscrito nesta campanha.' : 'O organizador vai confirmar a tua inscrição.',
      );
      await load();
    } catch (e) {
      Alert.alert('Erro', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelRegistration() {
    if (!reg) return;
    if (!(await confirm('Cancelar inscrição', 'Queres mesmo cancelar a tua inscrição?', 'Cancelar inscrição', true))) return;
    await run(() => api.patchRegistration(campaign!.id, reg.id, { status: 2 }), 'Inscrição cancelada.');
  }

  async function handleStatusChange(next: CampaignStatusKey) {
    if (next === campaign!.editStatus) return;
    const label = statusInfo(next).label;
    if (!(await confirm('Alterar estado', `Mudar o estado da campanha para «${label}»?`, 'Alterar'))) return;
    await run(() => api.updateCampaignStatus(campaign!, next));
  }

  async function handleDelete() {
    if (!(await confirm('Eliminar campanha', 'Esta ação não pode ser desfeita.', 'Eliminar', true))) return;
    setBusy(true);
    try {
      await api.deleteCampaign(campaign!.id);
      router.back();
    } catch (e) {
      Alert.alert('Erro', errorMessage(e));
      setBusy(false);
    }
  }

  const m = campaign.metrics;
  const dates =
    campaign.startDate === campaign.endDate
      ? formatDate(campaign.startDate)
      : `${formatDate(campaign.startDate)} – ${formatDate(campaign.endDate)}`;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} />}
    >
      <Badge label={status.label} tone={status.tone} />
      <Text style={styles.title}>{campaign.title}</Text>
      <InfoRow icon="calendar-outline" text={dates} />
      {campaign.meetingTime ? <InfoRow icon="time-outline" text={`Encontro às ${campaign.meetingTime.slice(0, 5)}`} /> : null}
      <InfoRow icon="flag-outline" text={campaign.meetingLocation} />
      {campaign.organizer ? <InfoRow icon="person-outline" text={`Organizado por ${campaign.organizer.name}`} /> : null}

      {campaign.description && campaign.description !== campaign.meetingLocation ? (
        <Text style={styles.description}>{campaign.description}</Text>
      ) : null}

      <View style={styles.metrics}>
        <Metric value={String(m.registrationsCount)} label="Inscritos" />
        <Metric value={String(m.wasteCollectionsCount)} label="Recolhas" />
        <Metric value={formatKg(m.totalImpactWeightKg)} label="Recolhido" />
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
                loading={busy}
                style={{ marginTop: spacing.md }}
              />
            </>
          ) : canEnroll ? (
            <>
              <Text style={styles.actionTitle}>Queres participar?</Text>
              <Text style={styles.muted}>Inscreve-te e ajuda a limpar estas praias.</Text>
              <Button title="Inscrever-me" icon="hand-left-outline" onPress={handleEnroll} loading={busy} style={{ marginTop: spacing.md }} />
            </>
          ) : (
            <>
              <Text style={styles.actionTitle}>Inscrições</Text>
              <Text style={styles.muted}>
                {!ENROLLABLE_STATUSES.has(campaign.editStatus)
                  ? 'Esta campanha não está a aceitar inscrições.'
                  : (blockMessage ?? 'Não é possível inscrever-te nesta campanha.')}
              </Text>
              {blockMessage && ENROLLABLE_STATUSES.has(campaign.editStatus) ? (
                <Button title="Completar perfil" variant="secondary" small onPress={() => router.push('/profile/edit')} style={{ marginTop: spacing.md }} />
              ) : null}
            </>
          )}
        </Card>
      ) : null}

      {isManager ? (
        <Button
          title="Validar presenças (ler QR)"
          icon="scan-outline"
          onPress={() => router.push({ pathname: '/presence', params: { mode: 'scan' } })}
          style={{ marginTop: spacing.md }}
        />
      ) : null}

      {canRecord ? (
        <Button
          title="Registar recolha de resíduos"
          icon="trash-bin-outline"
          variant="secondary"
          onPress={() => router.push(`/campaign/${campaign.id}/collect`)}
          style={{ marginTop: spacing.md }}
        />
      ) : null}

      {/* Gestão (organizador / admin) */}
      {isManager ? (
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
          <Button title="Eliminar campanha" variant="danger" icon="trash-outline" small onPress={handleDelete} style={{ marginTop: spacing.md, alignSelf: 'flex-start' }} />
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

      <CampaignTabs campaign={campaign} isManager={isManager} reloadKey={reloadKey} onChanged={() => load()} />
    </ScrollView>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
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
  wasteRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  wasteName: { fontWeight: '600', color: colors.text },
});
