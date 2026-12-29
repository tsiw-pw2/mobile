import { StyleSheet, View } from 'react-native';
import type { DashboardOverview, KeyValueRow } from '@/api/types';
import { Text } from '@/components/Text';
import { Button, Card, SectionTitle } from '@/components/ui';
import { formatKg } from '@/lib/domain';
import { colors, palette, spacing, type } from '@/lib/theme';
import { formatNumber } from '@/lib/waste';

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
// A API devolve o mês como "AAAA-MM".
const monthLabel = (key: string) => MONTHS[Number(key.slice(5, 7)) - 1] ?? key;
const BAR_MAX = 120;

// O pormenor dos números da Mariva: na página própria e no painel do Resumo.
export function NumbersDetail({ data, onOpenCampaign }: { data: DashboardOverview; onOpenCampaign: (id: string) => void }) {
  const { nextCampaignId } = data;
  const maxWeight = Math.max(1, ...data.monthlyTrend.map((p) => p.weightKg));
  return (
    <View>
      {data.nextCampaignRows.length > 0 ? (
        <>
          <SectionTitle>Próxima campanha</SectionTitle>
          <Card>
            <KeyValues rows={data.nextCampaignRows} />
            {nextCampaignId ? <Button title="Abrir campanha" variant="light" onPress={() => onOpenCampaign(nextCampaignId)} style={{ marginTop: spacing.md }} /> : null}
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
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: 6 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  column: { flex: 1, alignItems: 'center', gap: spacing.xs },
  bar: { width: '80%', backgroundColor: palette.sky, borderBottomLeftRadius: 999, borderBottomRightRadius: 999 },
});
