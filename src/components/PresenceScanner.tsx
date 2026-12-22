import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useRef, useState, type ReactNode } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { usePatchRegistration } from '@/api/queries';
import { Mascot } from '@/components/Mascot';
import { goBack, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Avatar, Button, Card, EmptyState, IconButton, Loading } from '@/components/ui';
import { errorMessage, firstName } from '@/lib/domain';
import { decodePresence, type PresencePayload } from '@/lib/presence';
import { palette, radius, spacing, type } from '@/lib/theme';

type ScanState =
  | { kind: 'saving'; payload: PresencePayload }
  | { kind: 'ok'; payload: PresencePayload }
  | { kind: 'error'; title: string; message: string };

type Props = {
  // Só aceita códigos desta campanha. Sem ela, aceita os de qualquer campanha que a pessoa organize.
  campaignId?: string;
  onShowMine?: () => void;
  // Alternativa para quem não dá acesso à câmara.
  onManual?: () => void;
  // O que aparece por baixo da câmara.
  children?: ReactNode;
};

// Leitor de presenças: câmara em cima, folha branca em baixo com o resultado ou com quem já chegou.
export function PresenceScanner({ campaignId, onShowMine, onManual, children }: Props) {
  const insets = useSafeAreaInsets();
  const tray = useTray();
  const [permission, requestPermission] = useCameraPermissions();
  const [state, setState] = useState<ScanState | null>(null);
  const patch = usePatchRegistration();
  // A câmara continua a ler enquanto o estado não muda: esta trava é imediata.
  const locked = useRef(false);

  function fail(title: string, message: string) {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    setState({ kind: 'error', title, message });
  }

  async function onScanned({ data }: BarcodeScanningResult) {
    if (locked.current) return;
    locked.current = true;
    const payload = decodePresence(data);
    if (!payload) return fail('Este código não é da Mariva', 'Pede à pessoa para abrir o bilhete na app.');
    if (campaignId && payload.c !== campaignId) return fail('Este código é de outra limpeza', 'Pede à pessoa para abrir a de hoje.');
    setState({ kind: 'saving', payload });
    try {
      await patch.mutateAsync({ campaignId: payload.c, registrationId: payload.r, body: { attendance: true } });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setState({ kind: 'ok', payload });
    } catch (e) {
      const status = e instanceof ApiError ? e.status : null;
      if (status === 403) fail('Não organizas esta limpeza', 'Só quem a organiza ou administra pode marcar esta presença.');
      else if (status === 404) fail('Esta inscrição já não existe', 'A pessoa pode ter cancelado. Pede-lhe para abrir o bilhete outra vez.');
      else fail('A presença não ficou marcada', errorMessage(e));
    }
  }

  function scanAgain() {
    setState(null);
    locked.current = false;
  }

  async function undo(payload: PresencePayload) {
    try {
      await patch.mutateAsync({ campaignId: payload.c, registrationId: payload.r, body: { attendance: false } });
      scanAgain();
    } catch (e) {
      tray.error(e);
    }
  }

  if (!permission) return <Screen title="Ler QR" leading="close"><Loading /></Screen>;
  if (!permission.granted) {
    const refused = !permission.canAskAgain;
    return (
      <Screen
        title="Ler QR"
        leading="close"
        footer={
          <>
            <Button title={refused ? 'Abrir definições' : 'Permitir câmara'} onPress={() => void (refused ? Linking.openSettings() : requestPermission())} />
            {onManual ? <Button title="Marcar à mão" variant="secondary" onPress={onManual} /> : null}
            {onShowMine ? <Button title="Ver o meu QR" variant="ghost" onPress={onShowMine} /> : null}
          </>
        }
      >
        <EmptyState
          title={refused ? 'A câmara está desligada para a Mariva' : 'Precisamos da câmara'}
          message={
            refused
              ? `Ativa a câmara nas definições do telemóvel${onManual ? ', ou marca as presenças à mão' : ''}.`
              : 'Só a usamos para ler o QR de quem chega.'
          }
        />
      </Screen>
    );
  }

  if (state?.kind === 'ok') {
    const { payload } = state;
    return (
      <Screen
        title="Presença marcada"
        leading="none"
        background={palette.green}
        right={<IconButton icon="x" label="Fechar" elevated onPress={goBack} />}
        contentStyle={{ justifyContent: 'center', alignItems: 'center' }}
        footer={
          <>
            <Button title="Ler o próximo" onPress={scanAgain} />
            <Button title="Anular" variant="ghost" onPress={() => void undo(payload)} loading={patch.isPending} />
          </>
        }
      >
        <Mascot size={144} />
        <Text style={[type.number, styles.centered, { marginTop: spacing.xl }]} adjustsFontSizeToFit numberOfLines={1}>
          Olá, {firstName(payload.n) || 'boas-vindas'}
        </Text>
        <Card color={palette.white} style={styles.person}>
          <Avatar name={payload.n || '?'} />
          <View style={{ flex: 1 }}>
            <Text style={type.bodyMedium}>{payload.n || 'Voluntário'}</Text>
            <Text style={type.small}>{payload.t}</Text>
          </View>
        </Card>
      </Screen>
    );
  }

  const frame = state?.kind === 'error' ? palette.coral : palette.sun;
  return (
    <View style={styles.page}>
      <View style={styles.camera}>
        <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={state ? undefined : onScanned} />
        <View style={styles.frameWrap} pointerEvents="none">
          <View style={[styles.frame, { borderColor: frame }]} />
        </View>
        <View style={[styles.bar, { top: insets.top + spacing.sm }]}>
          <IconButton icon="x" label="Fechar" elevated onPress={goBack} />
          <View style={styles.title}>
            <Text style={type.subheading} accessibilityRole="header">
              Ler QR
            </Text>
          </View>
          {onShowMine ? <IconButton icon="qr-code" label="Ver o meu QR" elevated onPress={onShowMine} /> : <View style={{ width: 44 }} />}
        </View>
      </View>
      <View style={[styles.sheet, { flex: children && !state ? 1.1 : undefined }]}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.xl, paddingBottom: Math.max(insets.bottom, spacing.lg), gap: spacing.lg }}>
          {state?.kind === 'saving' ? (
            <Message title="A marcar a presença" text={state.payload.n} />
          ) : state ? (
            <>
              <Message title={state.title} text={state.message} />
              <Button title="Ler outro código" onPress={scanAgain} />
            </>
          ) : (
            (children ?? <Message title="Aponta para o QR" text="Está no bilhete de quem chega." />)
          )}
        </ScrollView>
      </View>
    </View>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <View style={{ gap: spacing.xs }} accessibilityLiveRegion="polite">
      <Text style={type.heading}>{title}</Text>
      <Text style={type.body}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: palette.neutral950 },
  camera: { flex: 1, marginBottom: -radius.sheet },
  frameWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 220, height: 220, borderWidth: 4, borderRadius: radius.sheet },
  bar: { position: 'absolute', left: spacing.lg, right: spacing.lg, flexDirection: 'row', justifyContent: 'space-between' },
  // Fundo branco: por trás está a imagem da câmara.
  title: { height: 44, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.pill, backgroundColor: palette.white },
  sheet: { backgroundColor: palette.white, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, borderCurve: 'continuous' },
  centered: { textAlign: 'center' },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, alignSelf: 'stretch', marginTop: spacing.xxl },
});
