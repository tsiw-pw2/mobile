import { router } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { useDashboard } from '@/api/queries';
import { NumbersDetail } from '@/components/NumbersDetail';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Card, ErrorState, Loading, OfflineNotice } from '@/components/ui';
import { usePullToRefresh } from '@/hooks/useRefresh';
import { colors, type } from '@/lib/theme';
import { formatNumber } from '@/lib/waste';

export default function NumbersScreen() {
  const { data, error, isPending, refetch } = useDashboard();
  const { refreshing, onRefresh } = usePullToRefresh(refetch);
  if (!data) return <Screen title="Números da Mariva">{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;

  const { metrics } = data;
  return (
    <Screen title="Números da Mariva" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <OfflineNotice />
      <Card style={styles.metrics}>
        <Metric value={metrics.campaignCount} label="campanhas" />
        <Metric value={metrics.userCount} label="pessoas" />
        <Metric value={metrics.beachCount} label="praias" />
      </Card>

      <NumbersDetail data={data} onOpenCampaign={(id) => router.push(`/campaign/${id}`)} />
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

const styles = StyleSheet.create({
  metrics: { flexDirection: 'row', paddingVertical: 20 },
});
