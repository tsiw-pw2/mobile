import { router } from 'expo-router';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useMyImpact, useMyRegistrations } from '@/api/queries';
import type { HistoryItem } from '@/api/types';
import { Metric, Metrics } from '@/components/Metric';
import { Text } from '@/components/Text';
import { Badge, Card, EmptyState, ErrorState, InfoRow, ListItem, Loading, OfflineNotice, SectionTitle } from '@/components/ui';
import { WasteByType } from '@/components/WasteByType';
import { usePullToRefresh } from '@/hooks/useRefresh';
import { formatDate, formatKg, participationInfo } from '@/lib/domain';
import { colors, spacing } from '@/lib/theme';

export default function ImpactScreen() {
  const impactQuery = useMyImpact();
  const historyQuery = useMyRegistrations();
  const { refreshing, onRefresh } = usePullToRefresh(() => Promise.all([impactQuery.refetch(), historyQuery.refetch()]));
  const impact = impactQuery.data;
  const history = historyQuery.data;

  if (impactQuery.isPending || historyQuery.isPending) return <Loading />;
  if (!impact || !history) return <ErrorState error={impactQuery.error ?? historyQuery.error} onRetry={onRefresh} />;

  return (
    <FlatList
      data={history.items}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (historyQuery.hasNextPage && !historyQuery.isFetchingNextPage) void historyQuery.fetchNextPage();
      }}
      ListHeaderComponent={
        <View>
          <OfflineNotice />
          <Metrics>
            <Metric value={impact.campaignsCount} label="Campanhas" />
            <Metric value={impact.beachesCount} label="Praias" />
            <Metric value={impact.totalImpactWeightKg} format={formatKg} label="Recolhido" />
          </Metrics>
          <Text style={styles.note}>
            Contam só as campanhas com presença confirmada. O peso é o total recolhido por todos nessas campanhas.
          </Text>
          {impact.wasteByType.length > 0 ? (
            <>
              <SectionTitle>Resíduos por tipo</SectionTitle>
              <WasteByType rows={impact.wasteByType} />
            </>
          ) : null}
          <SectionTitle>Histórico</SectionTitle>
        </View>
      }
      ListEmptyComponent={
        <EmptyState icon="calendar-outline" title="Ainda sem participações" message="As campanhas em que te inscreveres aparecem aqui." />
      }
      ListFooterComponent={historyQuery.isFetchingNextPage ? <ActivityIndicator style={{ margin: spacing.lg }} /> : undefined}
      renderItem={({ item, index }) => (
        <ListItem index={index}>
          <HistoryCard item={item} />
        </ListItem>
      )}
    />
  );
}

function HistoryCard({ item }: { item: HistoryItem }) {
  const { campaign } = item;
  const info = participationInfo(item);
  return (
    <Card onPress={() => router.push(`/campaign/${campaign.id}`)}>
      <Badge label={info.label} tone={info.tone} />
      <Text style={styles.title}>{campaign.title}</Text>
      <InfoRow
        icon="calendar-outline"
        text={
          campaign.startDate === campaign.endDate
            ? formatDate(campaign.startDate)
            : `${formatDate(campaign.startDate)} – ${formatDate(campaign.endDate)}`
        }
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  note: { fontSize: 13, color: colors.textSoft, marginTop: spacing.md },
  title: { fontSize: 17, fontWeight: '600', color: colors.text, marginTop: spacing.sm, marginBottom: 2 },
});
