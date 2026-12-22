import { router } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { useDashboard } from '@/api/queries';
import type { KeyValueRow } from '@/api/types';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Button, Card, ErrorState, Loading, OfflineNotice, SectionTitle } from '@/components/ui';
import { usePullToRefresh } from '@/hooks/useRefresh';
import { formatKg } from '@/lib/domain';
import { colors, palette, spacing, type } from '@/lib/theme';
import { formatNumber } from '@/lib/waste';

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
// A API devolve o mês como "AAAA-MM".
const monthLabel = (key: string) => MONTHS[Number(key.slice(5, 7)) - 1] ?? key;
const BAR_MAX = 120;

export default function NumbersScreen() {
  const { data, error, isPending, refetch } = useDashboard();
  const { refreshing, onRefresh } = usePullToRefresh(refetch);
  if (!data) return <Screen title="Números da Mariva">{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;

  const { metrics, nextCampaignId } = data;
  const maxWeight = Math.max(1, ...data.monthlyTrend.map((p) => p.weightKg));
  return (
    <Screen title="Números da Mariva" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <OfflineNotice />
      <Card style={styles.metrics}>
        <Metric value={metrics.campaignCount} label="campanhas" />
        <Metric value={metrics.userCount} label="pessoas" />
        <Metric value={metrics.beachCount} label="praias" />
      </Card>

      {data.nextCampaignRows.length > 0 ? (
        <>
          <SectionTitle>Próxima campanha</SectionTitle>
          <Card>
            <KeyValues rows={data.nextCampaignRows} />
            {nextCampaignId ? <Button title="Abrir campanha" small variant="light" onPress={() => router.push(`/campaign/${nextCampaignId}`)} style={{ marginTop: spacing.md, alignSelf: 'flex-start' }} /> : null}
          </Card>
        </>
      ) : null}

      <SectionTitle>Limpezas</SectionTitle>
      <Card>
        <KeyValues rows={data.cleaningStatsRows} />
      </Card>

      {data.monthlyTrend.length > 0 ? (
        <>
          <SectionTitle>Quilos por mês</SectionTitle>
          <Card style={styles.chart}>
            {data.monthlyTrend.map((p) => (
              <View key={p.month} style={styles.column} accessible accessibilityLabel={`${monthLabel(p.month)}: ${formatKg(p.weightKg)}`}>
                <Text style={type.caption}>{formatNumber(p.weightKg, 0)}</Text>
                <View style={[styles.bar, { height: Math.max(6, (p.weightKg / maxWeight) * BAR_MAX) }]} />
                <Text style={[type.caption, { color: colors.textSoft }]} numberOfLines={1}>
                  {monthLabel(p.month)}
                </Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {data.topBeaches.length > 0 ? (
        <>
          <SectionTitle>Praias com mais recolhas</SectionTitle>
          <Card>
            <KeyValues rows={data.topBeaches.map((b, i) => ({ label: `${i + 1}. ${b.name}`, value: formatKg(b.weightKg) }))} />
          </Card>
        </>
      ) : null}

      {data.wasteByTypeRows.length > 0 ? (
        <>
          <SectionTitle>Resíduos por tipo</SectionTitle>
          <Card>
            <KeyValues rows={data.wasteByTypeRows} />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function Metric({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={type.heading}>{formatNumber(value)}</Text>
      <Text style={[type.small, { color: colors.textSoft }]}>{label}</Text>
    </View>
  );
}

function KeyValues({ rows }: { rows: KeyValueRow[] }) {
  return (
    <>
      {rows.map((r) => (
        <View key={r.label} style={styles.row}>
          <Text style={[type.body, { color: colors.textSoft, flexShrink: 1 }]}>{r.label}</Text>
          <Text style={[type.bodyMedium, { textAlign: 'right', flexShrink: 1 }]}>{r.value}</Text>
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  metrics: { flexDirection: 'row', paddingVertical: 20 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: 6 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  column: { flex: 1, alignItems: 'center', gap: spacing.xs },
  bar: { width: '80%', backgroundColor: palette.sky, borderBottomLeftRadius: 999, borderBottomRightRadius: 999 },
});
