import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, FlatList, RefreshControl } from 'react-native';
import { useUserCampaigns } from '@/api/queries';
import { Screen } from '@/components/Screen';
import { Card, EmptyState, ErrorState, Loading, Row } from '@/components/ui';
import { usePullToRefresh } from '@/hooks/useRefresh';
import { compactDate } from '@/lib/domain';
import { palette, spacing } from '@/lib/theme';

export default function UserCampaignsScreen() {
  const { id, kind } = useLocalSearchParams<{ id: string; kind: 'attended' | 'organized' }>();
  const organized = kind === 'organized';
  const { data, error, isPending, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } = useUserCampaigns(id, organized ? 'organized' : 'attended');
  const { refreshing, onRefresh } = usePullToRefresh(refetch);
  return (
    <Screen title={organized ? 'Limpezas que organizou' : 'Limpezas em que esteve'} fixed>
      {!data ? (
        isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <FlatList
          data={data.items}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ flexGrow: 1, gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: 48 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
          }}
          ListEmptyComponent={<EmptyState title={organized ? 'Ainda não organizou nenhuma' : 'Ainda não esteve em nenhuma'} message="Quando houver, aparecem aqui." />}
          ListFooterComponent={isFetchingNextPage ? <ActivityIndicator /> : undefined}
          renderItem={({ item }) => (
            <Card style={{ paddingVertical: spacing.sm }}>
              <Row icon={organized ? 'flag' : 'waves'} color={organized ? palette.green : palette.sky} title={item.title} detail={compactDate(item.startDate)} onPress={() => router.push(`/campaign/${item.id}`)} />
            </Card>
          )}
        />
      )}
    </Screen>
  );
}
