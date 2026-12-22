import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { pt } from 'date-fns/locale';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMyUpcomingCampaigns, usePublicMap } from '@/api/queries';
import type { CampaignListItem, MapPin } from '@/api/types';
import { awningColors } from '@/components/Awning';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { AwningCard, Badge, Button, Card, SectionTitle } from '@/components/ui';
import { compactDate, dayMonth, longDay, plural, statusInfo, todayIso, vacanciesBadge } from '@/lib/domain';
import { toIsoDay } from '@/lib/presence';
import { colors, palette, radius, spacing, type, type Tone } from '@/lib/theme';

const FIRST_SHOWN = 4;
// O que a API devolve quando a limpeza ainda não tem praia.
const NO_BEACH = '—';

// "Hoje", "Amanhã", "Daqui a 4 dias"
function countdown(iso: string): string {
  const days = differenceInCalendarDays(parseISO(iso), new Date());
  if (days < 0) return 'A decorrer';
  if (days === 0) return 'Hoje';
  return days === 1 ? 'Amanhã' : `Daqui a ${days} dias`;
}

// Folha de calendário com as cores da praia.
function DayBlock({ iso, beach, faded }: { iso: string; beach: string; faded?: boolean }) {
  const date = parseISO(iso);
  const part = (pattern: string) => format(date, pattern, { locale: pt }).replace('.', '');
  return (
    <View style={[styles.day, { backgroundColor: faded ? palette.neutral200 : awningColors(beach)[0] }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={type.heading}>{part('d')}</Text>
      <Text style={type.caption}>{part('MMM')}</Text>
    </View>
  );
}

type ItemProps = { id: string; title: string; day: string; beach: string; when: string; badge?: { label: string; tone: Tone }; faded?: boolean };

function CampaignRow({ id, title, day, beach, when, badge, faded }: ItemProps) {
  return (
    <Card onPress={() => router.push(`/campaign/${id}`)} label={[title, when, beach, badge?.label].filter(Boolean).join(', ')} style={styles.row}>
      <DayBlock iso={day} beach={beach.split(', ')[0]} faded={faded} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={type.bodyMedium} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.soft}>{when}</Text>
        {beach !== NO_BEACH ? (
          <Text style={styles.soft} numberOfLines={1}>
            {beach}
          </Text>
        ) : null}
        {badge ? <Badge {...badge} style={styles.badge} /> : null}
      </View>
    </Card>
  );
}

// Limpeza da lista completa: com filtros ou já terminada.
export function CampaignListCard({ item }: { item: CampaignListItem }) {
  const [start, end] = [toIsoDay(item.startDate), toIsoDay(item.endDate)];
  const { label, tone } = statusInfo(item.statusKey);
  const done = item.statusKey === 'concluida';
  return (
    <CampaignRow
      id={item.id}
      title={item.title}
      day={start}
      beach={item.beach}
      when={start === end ? compactDate(start) : `${compactDate(start)} a ${compactDate(end)}`}
      badge={done ? undefined : { label, tone }}
      faded={done || item.statusKey === 'cancelada'}
    />
  );
}

// A próxima limpeza de quem está a ver, em destaque.
function NextCard({ item, pin, time, organizes }: { item: CampaignListItem; pin?: MapPin; time?: string | null; organizes: boolean }) {
  const start = toIsoDay(item.startDate);
  const live = start <= todayIso();
  const beach = item.beach.split(', ')[0];
  const open = () => router.push(`/campaign/${item.id}`);
  const action = organizes
    ? live
      ? { title: 'Abrir o painel do dia', onPress: () => router.push(`/campaign/${item.id}/day`) }
      : { title: 'Ver a limpeza', onPress: open }
    : live
      ? { title: 'Mostrar o meu QR', onPress: () => router.push({ pathname: '/presence', params: { campaign: item.id, mode: 'show' } }) }
      : { title: 'Ver a limpeza', onPress: open };
  return (
    <AwningCard color={palette.sky} bandHeight={24}>
      <View style={styles.next}>
        <View style={{ gap: spacing.xs }}>
          <Text style={type.smallMedium}>{countdown(start)}</Text>
          <Text style={type.heading}>{item.title}</Text>
        </View>
        <View style={{ gap: spacing.sm }}>
          <View style={styles.fact}>
            <Icon name="calendar" size={20} />
            <Text style={styles.factText}>
              {start === toIsoDay(item.endDate) ? longDay(start) : `${dayMonth(start)} a ${dayMonth(toIsoDay(item.endDate))}`}
              {time ? `, às ${time}` : ''}
            </Text>
          </View>
          <View style={styles.fact}>
            <Icon name="map" size={20} />
            <Text style={styles.factText}>{[pin?.meetingLocation, beach].filter((v) => v && v !== NO_BEACH).join(', ')}</Text>
          </View>
          {organizes && pin ? (
            <View style={styles.fact}>
              <Icon name="users" size={20} />
              <Text style={styles.factText}>{plural(pin.registrationsCount, 'pessoa inscrita', 'pessoas inscritas')}</Text>
            </View>
          ) : null}
        </View>
        <Button {...action} />
      </View>
    </AwningCard>
  );
}

type Upcoming = { id: string; title: string; day: string; time: string | null; beach: string; started: boolean; badge?: { label: string; tone: Tone } };

// Todas as limpezas marcadas que o mapa conhece, da mais próxima para a mais distante.
function upcomingFromMap(pins: MapPin[]): Upcoming[] {
  const found = new Map<string, Upcoming>();
  for (const pin of pins) {
    const beach = [pin.beachName, pin.municipality].filter(Boolean).join(', ');
    found.set(pin.campaignId, { id: pin.campaignId, title: pin.title, day: pin.startDate, time: pin.meetingTime, beach, started: pin.hasStarted, badge: pin.status === 'encerrada_inscricoes' ? statusInfo(pin.status) : vacanciesBadge(pin) });
  }
  // As outras da mesma praia vêm sem vagas; só entram se ainda não tiverem aparecido com o detalhe todo.
  for (const pin of pins) {
    for (const other of pin.otherCampaigns) {
      if (found.has(other.campaignId)) continue;
      const beach = [pin.beachName, pin.municipality].filter(Boolean).join(', ');
      found.set(other.campaignId, { id: other.campaignId, title: other.title, day: other.startDate, time: other.meetingTime, beach, started: other.startDate < todayIso() });
    }
  }
  return [...found.values()].sort((a, b) => `${a.day}${a.time ?? ''}`.localeCompare(`${b.day}${b.time ?? ''}`));
}

// Topo do separador, sem filtros: o que é meu, o que está aberto e o que está a acontecer.
export function CampaignOverview({ userId, manages, hasPast }: { userId?: string; manages: boolean; hasPast: boolean }) {
  const [all, setAll] = useState(false);
  const [allMine, setAllMine] = useState(false);
  const mineQuery = useMyUpcomingCampaigns();
  const pins = usePublicMap().data?.pins ?? [];
  const today = todayIso();
  const mine = (mineQuery.data?.items ?? [])
    .filter((c) => toIsoDay(c.endDate) >= today && c.statusKey !== 'cancelada' && c.statusKey !== 'concluida')
    .sort((a, b) => toIsoDay(a.startDate).localeCompare(toIsoDay(b.startDate)));
  const mineIds = new Set(mine.map((c) => c.id));
  const scheduled = upcomingFromMap(pins);
  const timeOf = (id: string) => scheduled.find((c) => c.id === id)?.time;
  const others = scheduled.filter((c) => !mineIds.has(c.id));
  const open = others.filter((c) => !c.started);
  const live = others.filter((c) => c.started);
  const [next, ...later] = mine;
  const when = (day: string, time?: string | null) => [countdown(day), time ? `às ${time}` : null].filter(Boolean).join(', ');
  const row = (c: Upcoming) => <CampaignRow key={c.id} id={c.id} title={c.title} day={c.day} beach={c.beach} when={c.started ? 'A decorrer' : when(c.day, c.time)} badge={c.started ? undefined : c.badge} />;

  return (
    <View style={styles.overview}>
      {next ? (
        <View style={styles.section}>
          <SectionTitle>{later.length > 0 ? 'As tuas próximas limpezas' : 'A tua próxima limpeza'}</SectionTitle>
          <NextCard item={next} pin={pins.find((p) => p.campaignId === next.id)} time={timeOf(next.id)} organizes={next.organizerId === userId} />
          {(allMine ? later : later.slice(0, FIRST_SHOWN)).map((c) => {
            const status = statusInfo(c.statusKey);
            const day = toIsoDay(c.startDate);
            return (
              <CampaignRow
                key={c.id}
                id={c.id}
                title={c.title}
                day={day}
                beach={c.beach}
                when={day <= today ? 'A decorrer' : when(day, timeOf(c.id))}
                badge={c.organizerId === userId ? { label: status.label, tone: status.tone } : undefined}
              />
            );
          })}
          {later.length > FIRST_SHOWN ? <Button title={allMine ? 'Ver menos' : `Ver as tuas ${mine.length}`} variant="secondary" onPress={() => setAllMine(!allMine)} /> : null}
        </View>
      ) : mineQuery.data && !manages && open.length > 0 ? (
        <Card color={palette.sun} style={styles.first}>
          <Text style={type.subheading}>Ainda não tens limpezas marcadas</Text>
          <Text style={type.body}>Toca numa das que estão em baixo para veres os detalhes e te inscreveres.</Text>
        </Card>
      ) : null}

      {open.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle right={<Text style={styles.soft}>{open.length}</Text>}>{mine.length > 0 ? 'Outras limpezas marcadas' : 'Próximas limpezas'}</SectionTitle>
          {(all ? open : open.slice(0, FIRST_SHOWN)).map(row)}
          {open.length > FIRST_SHOWN ? <Button title={all ? 'Ver menos' : `Ver todas (${open.length})`} variant="secondary" onPress={() => setAll(!all)} /> : null}
        </View>
      ) : null}

      {live.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle>A decorrer</SectionTitle>
          {live.map(row)}
        </View>
      ) : null}

      {hasPast ? <SectionTitle>Já aconteceram</SectionTitle> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  overview: { gap: spacing.xl, paddingTop: spacing.xs },
  section: { gap: spacing.sm },
  first: { gap: spacing.xs, padding: 20 },
  row: { flexDirection: 'row', gap: spacing.lg },
  day: { width: 56, height: 64, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  soft: { ...type.small, color: colors.textSoft },
  badge: { alignSelf: 'flex-start', marginTop: spacing.xs },
  next: { gap: spacing.lg, padding: 20 },
  fact: { flexDirection: 'row', gap: spacing.sm },
  factText: { ...type.body, flex: 1 },
});
