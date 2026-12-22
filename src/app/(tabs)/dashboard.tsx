import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Text } from '@/components/Text';
import { getDashboard } from '@/api/services';
import type { DashboardOverview, KeyValueRow } from '@/api/types';
import { Button, Card, ErrorState, Loading, SectionTitle } from '@/components/ui';
import { errorMessage, formatKg } from '@/lib/domain';
import { colors, palette, radius, shadows, spacing } from '@/lib/theme';

export default function DashboardScreen() {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    setError(null);
    try {
      setData(await getDashboard());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? 'Sem dados.'} onRetry={() => load()} />;

  const maxWeight = Math.max(1, ...data.monthlyTrend.map((p) => p.weightKg));

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
    >
      <View style={styles.metrics}>
        <Metric value={data.metrics.campaignCount} label="Campanhas" />
        <Metric value={data.metrics.beachCount} label="Praias" />
        <Metric value={data.metrics.userCount} label="Utilizadores" />
      </View>

      {data.nextCampaignRows.length > 0 ? (
        <>
          <SectionTitle>Próxima campanha</SectionTitle>
          <Card>
            <KeyValues rows={data.nextCampaignRows} />
            {data.nextCampaignId ? (
              <Button
                title="Abrir campanha"
                small
                variant="secondary"
                onPress={() => router.push(`/campaign/${data.nextCampaignId}`)}
                style={{ marginTop: spacing.md, alignSelf: 'flex-start' }}
              />
            ) : null}
          </Card>
        </>
      ) : null}

      <SectionTitle>Estatísticas de limpeza</SectionTitle>
      <Card>
        <KeyValues rows={data.cleaningStatsRows} />
      </Card>

      {data.monthlyTrend.length > 0 ? (
        <>
          <SectionTitle>Resíduos recolhidos por mês</SectionTitle>
          <Card>
            <View style={styles.chart}>
              {data.monthlyTrend.map((p) => (
                <View key={p.month} style={styles.barCol}>
                  <Text style={styles.barValue}>{Math.round(p.weightKg)}</Text>
                  <View style={[styles.bar, { height: Math.max(4, (p.weightKg / maxWeight) * 120) }]} />
                  <Text style={styles.barLabel} numberOfLines={1}>
                    {monthLabel(p.month)}
                  </Text>
                </View>
              ))}
            </View>
            <Text style={styles.chartNote}>Peso (kg) por mês</Text>
          </Card>
        </>
      ) : null}

      {data.topBeaches.length > 0 ? (
        <>
          <SectionTitle>Praias com mais recolhas</SectionTitle>
          <Card>
            {data.topBeaches.map((b, i) => (
              <View key={b.beachId} style={styles.kvRow}>
                <Text style={styles.kvLabel}>
                  {i + 1}. {b.name}
                </Text>
                <Text style={styles.kvValue}>
                  {b.collectionsCount} · {formatKg(b.weightKg)}
                </Text>
              </View>
            ))}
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
    </ScrollView>
  );
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// A API devolve o mês como "AAAA-MM".
function monthLabel(key: string): string {
  const m = Number(key.slice(5, 7));
  return MONTHS[m - 1] ?? key;
}

function Metric({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <AnimatedNumber value={value} style={styles.metricValue} />
    </View>
  );
}

function KeyValues({ rows }: { rows: KeyValueRow[] }) {
  return (
    <>
      {rows.map((r) => (
        <View key={r.label} style={styles.kvRow}>
          <Text style={styles.kvLabel}>{r.label}</Text>
          <Text style={styles.kvValue}>{r.value}</Text>
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: 48 },
  metrics: { flexDirection: 'row', gap: spacing.sm },
  metric: { flex: 1, backgroundColor: palette.white, borderRadius: radius.md, boxShadow: shadows.card, padding: spacing.md },
  metricLabel: { fontSize: 13, lineHeight: 18, fontWeight: '500', color: palette.neutral500 },
  metricValue: { fontSize: 26, lineHeight: 34, fontWeight: '500', color: palette.neutral950, fontVariant: ['tabular-nums'] },
  kvRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: 6 },
  kvLabel: { color: colors.textSoft, flexShrink: 1 },
  kvValue: { color: colors.text, fontWeight: '600', textAlign: 'right', flexShrink: 1 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 160 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '70%', backgroundColor: palette.neutral800, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  barValue: { fontSize: 10, color: colors.muted, marginBottom: 2 },
  barLabel: { fontSize: 10, color: colors.muted, marginTop: 4 },
  chartNote: { fontSize: 12, color: colors.muted, marginTop: spacing.sm, textAlign: 'center' },
});
