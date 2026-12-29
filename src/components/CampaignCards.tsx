import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { pt } from 'date-fns/locale';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import type { CampaignListItem, MapPin } from '@/api/types';
import { awningColors } from '@/components/Awning';
import { Text } from '@/components/Text';
import { Badge, Card } from '@/components/ui';
import { compactDate, statusInfo, todayIso, vacanciesBadge } from '@/lib/domain';
import { toIsoDay } from '@/lib/presence';
import { colors, palette, radius, spacing, type, type Tone } from '@/lib/theme';

// O que a API devolve quando a limpeza ainda não tem praia.
const NO_BEACH = '—';

// De hoje em diante: "Hoje", "Amanhã", "Daqui a 4 dias"
function countdown(iso: string): string {
  const days = differenceInCalendarDays(parseISO(iso), new Date());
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

type ItemProps = { id: string; title: string; day: string; beach: string; when: string; badge: { label: string; tone: Tone }; faded?: boolean };

function CampaignRow({ id, title, day, beach, when, badge, faded }: ItemProps) {
  return (
    <Card onPress={() => router.push(`/campaign/${id}`)} label={[title, when, beach !== NO_BEACH && beach, badge.label].filter(Boolean).join(', ')} style={styles.row}>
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
        <Badge {...badge} style={styles.badge} />
      </View>
    </Card>
  );
}

// Limpeza da lista. O mapa sabe as horas e as vagas das que estão marcadas.
export function CampaignListCard({ item, pin }: { item: CampaignListItem; pin?: MapPin }) {
  const [start, end] = [toIsoDay(item.startDate), toIsoDay(item.endDate)];
  const today = todayIso();
  const { label, tone } = statusInfo(item.statusKey);
  const over = item.statusKey === 'concluida' || item.statusKey === 'cancelada';
  const dates = start === end ? compactDate(start) : `${compactDate(start)} a ${compactDate(end)}`;
  const when = over || end < today ? dates : start < today ? 'A decorrer' : [start === end ? countdown(start) : dates, pin?.meetingTime ? `às ${pin.meetingTime}` : null].filter(Boolean).join(', ');
  return (
    <CampaignRow
      id={item.id}
      title={item.title}
      day={start}
      beach={item.beach}
      when={when}
      badge={pin && item.statusKey === 'aberta_inscricoes' ? vacanciesBadge(pin) : { label, tone }}
      faded={over}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.lg },
  day: { width: 56, height: 64, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  soft: { ...type.small, color: colors.textSoft },
  badge: { alignSelf: 'flex-start', marginTop: spacing.xs },
});
