import { format } from 'date-fns';
import { useKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView } from 'react-native';
import { useCampaign, useParticipatingCampaigns } from '@/api/queries';
import { CheckInButton } from '@/components/CheckInButton';
import { Mascot } from '@/components/Mascot';
import { PresenceScanner } from '@/components/PresenceScanner';
import { QrCode } from '@/components/QrCode';
import { goBack, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Ticket } from '@/components/Ticket';
import { useTray } from '@/components/Tray';
import { Button, Chip, EmptyState, ErrorState, IconButton, Loading, Stamp } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { canManage } from '@/lib/domain';
import { encodePresence, sortForPresence, toIsoDay } from '@/lib/presence';
import { shouldAskForReminders } from '@/lib/reminders';
import { addToCalendar } from '@/lib/share';
import { palette, spacing, type } from '@/lib/theme';

type Params = {
  campaign?: string;
  mode?: 'show' | 'scan';
  // Acabou de se inscrever: ao sair, pergunta-se uma vez pelos avisos.
  fresh?: string;
};

// Presença: abre pelos cartões do mapa, pelo gesto do pulso ou pelo link mariva://presence.
// Voluntário: o bilhete com o QR. Quem organiza: o leitor, com atalho para o seu próprio QR.
export default function PresenceScreen() {
  const params = useLocalSearchParams<Params>();
  const manager = canManage(useAuth().profile);
  const [mode, setMode] = useState(manager ? (params.mode ?? 'scan') : 'show');

  if (mode === 'scan') return <PresenceScanner onShowMine={() => setMode('show')} />;
  return <MyTicket preferredId={params.campaign} fresh={params.fresh === '1'} onScan={manager ? () => setMode('scan') : undefined} />;
}

type TicketProps = { preferredId?: string; fresh: boolean; onScan?: () => void };

function MyTicket({ preferredId, fresh, onScan }: TicketProps) {
  const { data, error, isPending, refetch } = useParticipatingCampaigns();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const candidates = sortForPresence(data?.items ?? []);
  const isCandidate = (id?: string | null) => candidates.some((c) => c.id === id);
  // A que foi tocada; senão, a campanha de onde se veio; senão, a mais relevante.
  const selectedId = isCandidate(chosenId) ? chosenId : isCandidate(preferredId) ? preferredId : candidates[0]?.id;

  if (!selectedId) {
    return (
      <Screen leading="close" right={onScan ? <IconButton icon="camera" label="Ler QR" onPress={onScan} /> : null}>
        {isPending ? (
          <Loading />
        ) : !data ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : (
          <EmptyState
            title="Ainda não tens bilhetes"
            message="Quando te inscreveres numa limpeza, o teu QR aparece aqui."
            action={{ title: 'Procurar limpezas', onPress: () => router.navigate('/') }}
          />
        )}
      </Screen>
    );
  }

  // Logo depois da inscrição só interessa o bilhete novo.
  const chips =
    candidates.length > 1 && !fresh ? (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, marginHorizontal: -spacing.lg, marginBottom: spacing.lg }}
        contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}
      >
        {candidates.map((c) => (
          <Chip key={c.id} label={c.title} selected={c.id === selectedId} onPress={() => setChosenId(c.id)} />
        ))}
      </ScrollView>
    ) : null;

  return <CampaignTicket key={selectedId} campaignId={selectedId} fresh={fresh} chips={chips} onScan={onScan} />;
}

// Com 5 s são 180 pedidos em 15 minutos, bem abaixo do limite da API (1000).
const PRESENCE_POLL_MS = 5_000;

type CampaignTicketProps = { campaignId: string; fresh: boolean; chips: React.ReactNode; onScan?: () => void };

// Consulta a campanha até a presença ficar confirmada; aí o bilhete azul passa a verde e carimbado.
function CampaignTicket({ campaignId, fresh, chips, onScan }: CampaignTicketProps) {
  const name = useAuth().profile?.name ?? '';
  const tray = useTray();
  const { data: campaign, error, isPending, refetch } = useCampaign(campaignId, {
    refetchInterval: (c) => (c?.viewerRegistration?.attendance === true ? false : PRESENCE_POLL_MS),
  });
  const registration = campaign?.viewerRegistration;
  const attended = registration?.attendance === true;
  const wasAttended = useRef<boolean | null>(null);
  // O ecrã não se apaga enquanto se espera na fila.
  useKeepAwake();

  useEffect(() => {
    if (wasAttended.current === false && attended) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (campaign) wasAttended.current = attended;
  }, [attended, campaign]);

  async function leave() {
    if (fresh && (await shouldAskForReminders())) return router.replace('/reminders');
    if (fresh) router.dismissTo('/');
    else goBack();
  }

  if (!campaign || !registration || registration.status === 2) {
    return (
      <Screen leading="close">
        {isPending ? (
          <Loading />
        ) : campaign ? (
          <EmptyState title="Já não tens inscrição" message="A tua inscrição nesta limpeza foi cancelada." />
        ) : (
          <ErrorState error={error} onRetry={() => void refetch()} />
        )}
      </Screen>
    );
  }

  const today = format(new Date(), 'yyyy-MM-dd');
  const isToday = toIsoDay(campaign.startDate) <= today && today <= toIsoDay(campaign.endDate);
  const background = attended ? palette.green : palette.sky;
  const close = <IconButton icon="x" label="Fechar" elevated onPress={() => void leave()} />;

  return (
    <Screen
      leading="none"
      background={background}
      right={
        <>
          {onScan ? <IconButton icon="camera" label="Ler QR" elevated onPress={onScan} /> : null}
          {close}
        </>
      }
      footer={
        attended ? (
          <Button title="Continuar" onPress={() => void leave()} />
        ) : (
          <>
            {isToday && registration.status === 1 ? <CheckInButton campaignId={campaign.id} /> : null}
            <Button title="Guardar no calendário" onPress={() => void addToCalendar(campaign.id).catch(tray.error)} />
            {fresh ? <Button title="Voltar ao mapa" variant="ghost" onPress={() => void leave()} /> : null}
          </>
        )
      }
    >
      {chips}
      <Text style={[type.title, { textAlign: 'center', marginBottom: spacing.xl }]} accessibilityRole="header">
        {attended ? 'Presença confirmada' : 'Estás inscrito'}
      </Text>
      <Ticket campaign={campaign} background={background}>
        {attended ? (
          <>
            <Mascot size={128} />
            <Stamp large />
          </>
        ) : (
          <QrCode value={encodePresence({ c: campaign.id, r: registration.id, n: name, t: campaign.title })} size={228} />
        )}
        <Text style={[type.label, { marginTop: spacing.sm, textAlign: 'center' }]}>{name}</Text>
        {attended ? null : (
          <Text style={[type.small, { textAlign: 'center' }]}>
            {registration.status === 0 ? 'Quem organiza ainda vai confirmar a tua inscrição' : 'Mostra este código à chegada'}
          </Text>
        )}
      </Ticket>
    </Screen>
  );
}
