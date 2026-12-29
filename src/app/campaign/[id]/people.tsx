import { ActivityIndicator, FlatList, RefreshControl } from 'react-native';
import { useRegistrations } from '@/api/queries';
import type { CampaignDetails } from '@/api/types';
import { ManagedCampaign } from '@/components/ManagedCampaign';
import { PersonRow } from '@/components/PersonRow';
import { Screen } from '@/components/Screen';
import { EmptyState, ErrorState, Loading, OfflineNotice } from '@/components/ui';
import { usePullToRefresh } from '@/hooks/useRefresh';
import { plural } from '@/lib/domain';
import { spacing } from '@/lib/theme';

export default function PeopleScreen() {
  return <ManagedCampaign title="Pessoas" live>{(campaign) => <People campaign={campaign} />}</ManagedCampaign>;
}

function People({ campaign }: { campaign: CampaignDetails }) {
  const list = useRegistrations(campaign.id);
  const { refreshing, onRefresh } = usePullToRefresh(list.refetch);
  const { attendedCount, registrationsCount } = campaign.metrics;
  return (
    <Screen title="Pessoas" subtitle={`${plural(registrationsCount, 'inscrito', 'inscritos')}, ${plural(attendedCount, 'presente', 'presentes')}`} fixed>
      {!list.data ? (
        list.isPending ? <Loading /> : <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : (
        <FlatList
          data={list.data.items}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ flexGrow: 1, gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: 48 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
          }}
          ListHeaderComponent={<OfflineNotice />}
          ListEmptyComponent={<EmptyState title="Ainda ninguém se inscreveu" message="As pessoas aparecem aqui assim que se inscreverem." />}
          ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator /> : undefined}
          renderItem={({ item }) => <PersonRow campaignId={campaign.id} registration={item} manage />}
        />
      )}
    </Screen>
  );
}
