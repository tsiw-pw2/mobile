import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition, SlideInDown, ZoomIn } from 'react-native-reanimated';
import { ApiError } from '@/api/client';
import { getCampaign, listCampaigns, patchRegistration } from '@/api/services';
import type { CampaignDetails, CampaignListItem } from '@/api/types';
import { QrCode } from '@/components/QrCode';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { Text } from '@/components/Text';
import { Badge, Button, Card, Chip, EmptyState, ErrorState, Loading } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import {
  canManage,
  errorMessage,
  formatDate,
  registrationStatusLabel,
  registrationStatusTone,
} from '@/lib/domain';
import { decodePresence, encodePresence, sortForPresence, type PresencePayload } from '@/lib/presence';
import { SPRING_SHEET, SPRING_SNAPPY } from '@/lib/motion';
import { palette, radius, shadows, spacing } from '@/lib/theme';

type Mode = 'show' | 'scan';

const pop = () => ZoomIn.springify().damping(SPRING_SNAPPY.damping).stiffness(SPRING_SNAPPY.stiffness);

// Ecrã de presença: abre pelo botão do cabeçalho, pelo gesto do pulso ou pelo link mariva://presence.
// Voluntário: mostra o QR da sua inscrição. Organizador/admin: lê QR codes e marca presença.
export default function PresenceScreen() {
  const { profile } = useAuth();
  const params = useLocalSearchParams<{ campaign?: string; mode?: Mode }>();
  const manager = canManage(profile);
  const [mode, setMode] = useState<Mode>(manager ? (params.mode ?? 'scan') : 'show');

  return (
    <View style={styles.screen}>
      {manager ? (
        <SegmentedTabs
          tabs={[
            { key: 'scan', label: 'Ler QR' },
            { key: 'show', label: 'O meu QR' },
          ]}
          selected={mode}
          onSelect={setMode}
          style={{ paddingHorizontal: spacing.lg }}
        />
      ) : null}
      {mode === 'scan' && manager ? <PresenceScanner /> : <MyPresence preferredCampaignId={params.campaign} />}
    </View>
  );
}

// --- Voluntário: o meu QR ---

function MyPresence({ preferredCampaignId }: { preferredCampaignId?: string }) {
  const [candidates, setCandidates] = useState<CampaignListItem[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    listCampaigns({ page: 1, pageSize: 50, scope: 'participating' })
      .then((res) => {
        if (!alive) return;
        const list = sortForPresence(res.items);
        setCandidates(list);
        setError(null);
        const preferred = list.find((c) => c.id === preferredCampaignId);
        setSelectedId(preferred?.id ?? list[0]?.id ?? null);
      })
      .catch((e) => alive && setError(errorMessage(e)));
    return () => {
      alive = false;
    };
  }, [preferredCampaignId, attempt]);

  if (error) return <ErrorState message={error} onRetry={() => setAttempt((n) => n + 1)} />;
  if (!candidates) return <Loading />;
  if (candidates.length === 0 || !selectedId) {
    return (
      <EmptyState
        icon="qr-code-outline"
        title="Sem inscrições ativas"
        message="Quando te inscreveres numa campanha, o teu QR de presença aparece aqui."
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {candidates.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {candidates.map((c) => (
            <Chip key={c.id} label={c.title} selected={c.id === selectedId} onPress={() => setSelectedId(c.id)} />
          ))}
        </ScrollView>
      ) : null}
      <RegistrationQr key={selectedId} campaignId={selectedId} />
    </ScrollView>
  );
}

// Com 5 s são 180 pedidos em 15 minutos, bem abaixo do limite da API (1000).
const PRESENCE_POLL_MS = 5_000;

// QR de uma inscrição; consulta a campanha periodicamente até a presença ficar confirmada.
function RegistrationQr({ campaignId }: { campaignId: string }) {
  const { profile } = useAuth();
  const [campaign, setCampaign] = useState<CampaignDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const attended = campaign?.viewerRegistration?.attendance === true;
  const wasAttended = useRef<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      getCampaign(campaignId)
        .then((c) => alive && setCampaign(c))
        .catch((e) => alive && setError(errorMessage(e)));
    void load();
    const id = attended ? null : setInterval(load, PRESENCE_POLL_MS);
    return () => {
      alive = false;
      if (id) clearInterval(id);
    };
  }, [campaignId, attended]);

  // Vibração quando o organizador confirma a presença enquanto o QR está aberto.
  useEffect(() => {
    if (wasAttended.current === false && attended) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    if (campaign) wasAttended.current = attended;
  }, [attended, campaign]);

  if (error && !campaign) return <Text style={styles.errorText}>{error}</Text>;
  if (!campaign) return <Loading />;

  const reg = campaign.viewerRegistration;
  if (!reg || reg.status === 2) {
    return <EmptyState icon="person-outline" title="Sem inscrição ativa" message="Não tens uma inscrição ativa nesta campanha." />;
  }

  const payload = encodePresence({ c: campaign.id, r: reg.id, n: profile?.name ?? '', t: campaign.title });

  return (
    <Animated.View entering={FadeInDown.springify().damping(SPRING_SHEET.damping).stiffness(SPRING_SHEET.stiffness)}>
      <Card style={styles.qrCard}>
        <Text style={styles.qrTitle} numberOfLines={2}>
          {campaign.title}
        </Text>
        <Text style={styles.qrDate}>
          {campaign.startDate === campaign.endDate
            ? formatDate(campaign.startDate)
            : `${formatDate(campaign.startDate)} – ${formatDate(campaign.endDate)}`}
          {campaign.meetingTime ? ` · ${campaign.meetingTime.slice(0, 5)}` : ''}
        </Text>
        <View style={[styles.qrFrame, attended && styles.qrFrameDone]}>
          <QrCode value={payload} size={232} />
          {attended ? (
            <Animated.View entering={FadeIn.duration(200)} style={styles.qrDoneOverlay}>
              <Animated.View entering={pop().delay(120)}>
                <Ionicons name="checkmark-circle" size={96} color={palette.emerald600} />
              </Animated.View>
            </Animated.View>
          ) : null}
        </View>
        {attended ? (
          <Badge label="Presença confirmada" tone="emerald" style={{ alignSelf: 'center' }} />
        ) : (
          <Badge label={registrationStatusLabel(reg.status)} tone={registrationStatusTone(reg.status)} style={{ alignSelf: 'center' }} />
        )}
        <Text style={styles.qrHint}>
          {attended
            ? 'Obrigado por participares! Já podes guardar o telemóvel.'
            : 'Mostra este código ao organizador no ponto de encontro para validar a tua presença.'}
        </Text>
        {!attended && Platform.OS !== 'web' ? (
          <Text style={styles.qrTip}>Dica: com a app aberta, roda o pulso duas vezes para chegares aqui.</Text>
        ) : null}
      </Card>
    </Animated.View>
  );
}

// --- Organizador: ler QR ---

type ScanState =
  | { kind: 'saving'; payload: PresencePayload }
  | { kind: 'ok'; payload: PresencePayload }
  | { kind: 'error'; message: string };

function PresenceScanner() {
  const [permission, requestPermission] = useCameraPermissions();
  const [state, setState] = useState<ScanState | null>(null);
  const locked = useRef(false);

  async function onScanned({ data }: BarcodeScanningResult) {
    if (locked.current) return;
    locked.current = true;
    const payload = decodePresence(data);
    if (!payload) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setState({ kind: 'error', message: 'Este QR code não é um código de presença da Mariva.' });
      return;
    }
    setState({ kind: 'saving', payload });
    try {
      await patchRegistration(payload.c, payload.r, { attendance: true });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setState({ kind: 'ok', payload });
    } catch (e) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const message =
        e instanceof ApiError && e.status === 403
          ? 'Só o organizador desta campanha ou um administrador pode validar esta presença.'
          : e instanceof ApiError && e.status === 404
            ? 'Esta inscrição já não existe.'
            : errorMessage(e);
      setState({ kind: 'error', message });
    }
  }

  function scanAgain() {
    setState(null);
    locked.current = false;
  }

  if (!permission) return <Loading />;
  if (!permission.granted) {
    return (
      <View style={styles.permission}>
        <Ionicons name="camera-outline" size={32} color={palette.neutral400} />
        <Text style={styles.permissionTitle}>Acesso à câmara</Text>
        <Text style={styles.permissionText}>A câmara é usada para ler o QR code de presença dos voluntários.</Text>
        <Button
          title={permission.canAskAgain ? 'Permitir câmara' : 'Abrir definições'}
          onPress={() => (permission.canAskAgain ? void requestPermission() : void Linking.openSettings())}
          style={{ marginTop: spacing.md, alignSelf: 'stretch' }}
        />
      </View>
    );
  }

  return (
    <View style={styles.scanner}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={state ? undefined : onScanned}
      />
      <View style={styles.viewfinderWrap} pointerEvents="none">
        <View style={styles.viewfinder}>
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />
        </View>
        <Text style={styles.scanHint}>Aponta para o QR code do voluntário</Text>
      </View>

      {state ? (
        // O painel sobe ao ler e muda de altura entre "a validar" e o resultado.
        <Animated.View
          entering={SlideInDown.springify().damping(SPRING_SHEET.damping).stiffness(SPRING_SHEET.stiffness)}
          layout={LinearTransition.springify().damping(SPRING_SHEET.damping).stiffness(SPRING_SHEET.stiffness)}
          style={styles.sheet}
        >
          {state.kind === 'saving' ? (
            <>
              <Text style={styles.sheetTitle}>A validar presença…</Text>
              <Text style={styles.sheetText}>{state.payload.n}</Text>
            </>
          ) : state.kind === 'ok' ? (
            <>
              <View style={styles.sheetRow}>
                <Animated.View entering={pop()}>
                  <Ionicons name="checkmark-circle" size={28} color={palette.emerald600} />
                </Animated.View>
                <Text style={styles.sheetTitle}>Presença confirmada</Text>
              </View>
              <Text style={styles.sheetName}>{state.payload.n || 'Voluntário'}</Text>
              <Text style={styles.sheetText}>{state.payload.t}</Text>
            </>
          ) : (
            <>
              <View style={styles.sheetRow}>
                <Animated.View entering={pop()}>
                  <Ionicons name="alert-circle" size={28} color={palette.red600} />
                </Animated.View>
                <Text style={styles.sheetTitle}>Não foi possível validar</Text>
              </View>
              <Text style={styles.sheetText}>{state.message}</Text>
            </>
          )}
          {state.kind !== 'saving' ? (
            <View style={styles.sheetActions}>
              <Button title="Ler outro" icon="scan-outline" onPress={scanAgain} style={{ flex: 1 }} />
              <Button title="Fechar" variant="secondary" onPress={() => router.back()} style={{ flex: 1 }} />
            </View>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}

const CORNER = 28;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.white },
  content: { padding: spacing.lg, paddingBottom: 48, gap: spacing.lg },
  chips: { gap: spacing.sm },
  errorText: { color: palette.red600, textAlign: 'center', marginTop: spacing.xl },
  qrCard: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  qrTitle: { fontSize: 18, lineHeight: 24, fontWeight: '600', color: palette.neutral950, textAlign: 'center' },
  qrDate: { fontSize: 14, color: palette.neutral500, marginTop: -6 },
  qrFrame: { padding: 8, borderRadius: radius.lg, backgroundColor: palette.white, boxShadow: shadows.card },
  qrFrameDone: { opacity: 0.9 },
  qrDoneOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    borderRadius: radius.lg,
  },
  qrHint: { fontSize: 14, lineHeight: 20, color: palette.neutral600, textAlign: 'center', maxWidth: 300 },
  qrTip: { fontSize: 13, lineHeight: 18, color: palette.neutral500, textAlign: 'center', maxWidth: 300 },
  permission: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.sm },
  permissionTitle: { fontSize: 16, fontWeight: '600', color: palette.neutral950 },
  permissionText: { fontSize: 14, lineHeight: 20, color: palette.neutral600, textAlign: 'center' },
  scanner: { flex: 1, backgroundColor: palette.neutral950 },
  viewfinderWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  viewfinder: { width: 240, height: 240 },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: palette.white },
  cornerTL: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 12 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 12 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 12 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 12 },
  scanHint: {
    color: palette.white,
    fontSize: 14,
    fontWeight: '500',
    backgroundColor: 'rgba(10, 10, 10, 0.55)',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  sheet: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.xl,
    backgroundColor: palette.white,
    borderRadius: 32,
    borderCurve: 'continuous',
    padding: spacing.xl,
    gap: 6,
    boxShadow: shadows.card,
  },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sheetTitle: { fontSize: 16, fontWeight: '600', color: palette.neutral950 },
  sheetName: { fontSize: 18, fontWeight: '600', color: palette.neutral950, marginTop: 4 },
  sheetText: { fontSize: 14, lineHeight: 20, color: palette.neutral600 },
  sheetActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
