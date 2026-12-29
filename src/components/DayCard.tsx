import { router, useNavigation } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useCampaign, useCampaigns } from '@/api/queries';
import type { CampaignDetails, MapPin } from '@/api/types';
import { MiniAwning } from '@/components/Awning';
import { QrCode } from '@/components/QrCode';
import { Text } from '@/components/Text';
import { Button, IconButton } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useEnrollments } from '@/hooks/useEnrollments';
import { useStored } from '@/hooks/useStored';
import { campaignHasEnded, campaignHasStarted, canManage, firstName, formatKg, shortBeach, shortDay, todayIso, tomorrowIso } from '@/lib/domain';
import { encodePresence, toIsoDay } from '@/lib/presence';
import { readReminderPrefs, type ReminderPrefs } from '@/lib/reminders';
import { openDirections } from '@/lib/share';
import { palette, radius, shadows, spacing, type } from '@/lib/theme';

const DAY_POLL_MS = 5_000;

const showQr = (campaign: string) => router.push({ pathname: '/presence', params: { campaign, mode: 'show' } });
const beachOf = (c: CampaignDetails) => c.beaches[0]?.name ?? '';

// O que se sabia de uma campanha da última vez, para reparar quando muda.
const signature = (c: CampaignDetails) => [c.startDate, c.meetingTime?.slice(0, 5) ?? '', c.meetingLocation].join('|');

function changeOf(before: string, c: CampaignDetails): { title: string; text: string } {
  const [day, time] = before.split('|');
  if (day !== c.startDate) return { title: 'O dia mudou', text: `Agora é ${shortDay(c.startDate)}` };
  if (time !== (c.meetingTime?.slice(0, 5) ?? '')) return { title: 'A hora mudou', text: c.meetingTime ? `Agora é às ${c.meetingTime.slice(0, 5)}` : 'A hora está por definir' };
  return { title: 'O local mudou', text: `Agora é em ${c.meetingLocation}` };
}

type Props = { pins: MapPin[]; onSelectBeach: (beachId: string) => void };

// O cartão mais importante do momento, por cima do mapa: mudanças, amanhã, hoje e resultados.
export function DayCard(props: Props) {
  const { profile } = useAuth();
  if (!profile) return null;
  return (
    <>
      <VolunteerCard key={profile.id} {...props} userId={profile.id} name={profile.name} />
      {canManage(profile) ? <OrganizerCard /> : null}
    </>
  );
}

function VolunteerCard({ pins, onSelectBeach, userId, name }: Props & { userId: string; name: string }) {
  const { all, cancelled, details, ready } = useEnrollments();
  const [known, setKnown] = useStored<Record<string, string>>(`conhecidas:${userId}`, {});
  const [seen, setSeen] = useStored<string[]>(`vistos:${userId}`, []);
  const [prefs, setPrefs] = useState<ReminderPrefs>();
  useEffect(() => {
    void readReminderPrefs().then(setPrefs);
  }, []);

  // Guarda o que ainda não se conhecia; o que mudou só é atualizado quando a pessoa fecha o aviso.
  useEffect(() => {
    if (!known || !ready) return;
    const fresh = details.filter((c) => !(c.id in known));
    if (fresh.length > 0) setKnown({ ...known, ...Object.fromEntries(fresh.map((c) => [c.id, signature(c)])) });
  }, [known, details, ready, setKnown]);

  if (!known || !seen || !prefs) return null;
  const dismiss = (id: string) => setSeen([...seen, id]);
  const today = todayIso();

  if (prefs.changes) {
    const changed = details.find((c) => c.startDate >= today && known[c.id] && known[c.id] !== signature(c));
    if (changed) {
      const accept = () => setKnown({ ...known, [changed.id]: signature(changed) });
      const change = changeOf(known[changed.id], changed);
      return (
        <BigCard color={palette.sun} {...change} beach={beachOf(changed)} onClose={accept}>
          <QrAndDirections campaign={changed} />
        </BigCard>
      );
    }
    const off = cancelled.find((c) => toIsoDay(c.startDate) >= today && !seen.includes(`cancelada:${c.id}`));
    if (off) {
      const day = toIsoDay(off.startDate);
      const when = day === today ? 'de hoje' : day === tomorrowIso() ? 'de amanhã' : `de ${shortDay(day).toLowerCase()}`;
      const close = () => dismiss(`cancelada:${off.id}`);
      return (
        <BigCard color={palette.white} title="Foi cancelada" text={`A limpeza ${when} não se realiza`} beach={off.beach} onClose={close}>
          <Button
            title="Ver outras limpezas"
            onPress={() => {
              close();
              router.setParams({ view: 'list' });
            }}
          />
        </BigCard>
      );
    }
  }

  const now = details.find((c) => c.startDate <= today && c.endDate >= today && !campaignHasEnded(c));
  if (now) return <TodayCard key={now.id} campaignId={now.id} name={name} userName={name} />;

  const ended = details.find((c) => campaignHasEnded(c) && !seen.includes(`fim:${c.id}`));
  if (ended) {
    const attended = ended.viewerRegistration?.attendance === true;
    const kg = Number(ended.metrics.totalImpactWeightKg);
    return (
      <BigCard
        color={attended ? palette.green : palette.sun}
        title={attended ? (kg > 0 ? `Recolhemos ${formatKg(kg)}` : 'A limpeza acabou') : 'Estiveste lá?'}
        text={attended ? ended.title : 'A tua presença não foi confirmada'}
        beach={beachOf(ended)}
        onClose={() => dismiss(`fim:${ended.id}`)}
      >
        <Button title={attended ? 'Ver o que fizemos' : 'Saber mais'} onPress={() => router.push(`/campaign/${ended.id}/result`)} />
      </BigCard>
    );
  }

  const tomorrow = details.find((c) => c.startDate === tomorrowIso());
  if (tomorrow) {
    return (
      <BigCard
        color={palette.sun}
        title={tomorrow.meetingTime ? `É amanhã às ${tomorrow.meetingTime.slice(0, 5)}` : 'É amanhã'}
        text={`${shortBeach(beachOf(tomorrow))}, ${tomorrow.meetingLocation}`}
        beach={beachOf(tomorrow)}
      >
        <QrAndDirections campaign={tomorrow} />
      </BigCard>
    );
  }

  if (prefs.news) {
    const visited = new Set(all.filter((c) => c.statusKey === 'concluida').flatMap((c) => c.beach.split(', ')));
    const mine = new Set(all.map((c) => c.id));
    const novelty = pins.find((p) => visited.has(p.beachName) && !p.hasStarted && !mine.has(p.campaignId) && !seen.includes(`nova:${p.campaignId}`));
    if (novelty) {
      const close = () => dismiss(`nova:${novelty.campaignId}`);
      return (
        <BigCard color={palette.sky} title={`Nova limpeza em ${shortBeach(novelty.beachName)}`} text={shortDay(novelty.startDate)} beach={novelty.beachName} onClose={close}>
          <Button
            title="Ver a limpeza"
            onPress={() => {
              close();
              onSelectBeach(novelty.beachId);
            }}
          />
        </BigCard>
      );
    }
  }
  return null;
}

// Hoje: o QR até a presença ser confirmada; depois, os quilos a subir.
function TodayCard({ campaignId, name, userName }: { campaignId: string; name: string; userName: string }) {
  const { data: campaign } = useCampaign(campaignId, { refetchInterval: () => DAY_POLL_MS });
  const navigation = useNavigation();
  const [collapsed, setCollapsed] = useState(false);
  const attended = campaign?.viewerRegistration?.attendance === true;
  const wasAttended = useRef<boolean | null>(null);

  useEffect(() => {
    if (!campaign) return;
    // Com o bilhete já aberto por cima, é ele que mostra a confirmação.
    if (wasAttended.current === false && attended && navigation.isFocused()) showQr(campaign.id);
    wasAttended.current = attended;
  }, [campaign, attended, navigation]);

  if (!campaign?.viewerRegistration) return null;
  const kg = Number(campaign.metrics.totalImpactWeightKg);

  if (attended) {
    return (
      <BigCard
        color={palette.green}
        title={kg > 0 ? `Já recolhemos ${formatKg(kg)}` : 'Bom trabalho'}
        text="A tua presença está confirmada"
        beach={beachOf(campaign)}
      >
        <Button title="Ver a campanha" onPress={() => router.push(`/campaign/${campaign.id}`)} />
      </BigCard>
    );
  }

  const place = [shortBeach(beachOf(campaign)), campaign.meetingTime?.slice(0, 5), campaign.meetingLocation].filter(Boolean).join(', ');
  const payload = encodePresence({ c: campaign.id, r: campaign.viewerRegistration.id, n: userName, t: campaign.title });
  return (
    <View style={[styles.card, { backgroundColor: palette.white }]}>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text style={type.heading}>É hoje, {firstName(name)}</Text>
          <Text style={type.small}>{place}</Text>
        </View>
        <IconButton
          icon={collapsed ? 'qr-code' : 'chevron-down'}
          label={collapsed ? 'Mostrar o meu QR' : 'Esconder o meu QR'}
          onPress={() => setCollapsed((c) => !c)}
        />
      </View>
      {collapsed ? null : (
        <View style={styles.qr}>
          <QrCode value={payload} size={236} />
          <Text style={type.label}>{campaignHasStarted(campaign) ? 'Mostra a quem organiza' : 'Mostra à chegada'}</Text>
          <Text style={type.small}>Funciona sem internet</Text>
        </View>
      )}
    </View>
  );
}

// Quem organiza uma limpeza hoje entra direto no painel do dia.
function OrganizerCard() {
  const { data } = useCampaigns({ scope: 'organizing', to: todayIso() });
  const today = todayIso();
  const campaign = data?.items.find(
    (c) => toIsoDay(c.startDate) <= today && toIsoDay(c.endDate) >= today && !['cancelada', 'concluida'].includes(c.statusKey ?? ''),
  );
  if (!campaign) return null;
  const [beach] = campaign.beach.split(', ');
  return (
    <BigCard color={palette.sky} title={`É hoje, em ${shortBeach(beach)}`} text={campaign.title} beach={beach}>
      <Button title="Abrir o painel do dia" onPress={() => router.push(`/campaign/${campaign.id}/day`)} />
    </BigCard>
  );
}

function QrAndDirections({ campaign }: { campaign: CampaignDetails }) {
  const [beach] = campaign.beaches;
  return (
    <View style={styles.actions}>
      <Button title="O meu QR" onPress={() => showQr(campaign.id)} style={{ flex: 1 }} />
      {beach ? <Button title="Como chegar" variant="light" onPress={() => void openDirections(beach)} style={{ flex: 1 }} /> : null}
    </View>
  );
}

type BigCardProps = { color: string; title: string; text: string; beach: string; children: ReactNode; onClose?: () => void };

export function BigCard({ color, title, text, beach, children, onClose }: BigCardProps) {
  return (
    <View style={[styles.card, { backgroundColor: color }]}>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text style={type.heading}>{title}</Text>
          <Text style={type.body}>{text}</Text>
        </View>
        {onClose ? <IconButton icon="x" label="Fechar aviso" onPress={onClose} style={{ backgroundColor: 'rgba(255, 255, 255, 0.5)' }} /> : <MiniAwning name={beach} size={42} on={color} />}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, borderCurve: 'continuous', padding: 20, gap: spacing.xl, boxShadow: shadows.elevated },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.sm },
  qr: { alignItems: 'center', gap: spacing.xs },
});
