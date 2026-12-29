import { router } from 'expo-router';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useCampaign, useMyImpact, useMyRegistrations } from '@/api/queries';
import type { HistoryItem } from '@/api/types';
import { awningColors, AwningBand } from '@/components/Awning';
import { Mascot } from '@/components/Mascot';
import { PressableScale } from '@/components/PressableScale';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Badge, Button, Card, EmptyState, ErrorState, Loading, OfflineNotice, Stamp } from '@/components/ui';
import { usePullToRefresh } from '@/hooks/useRefresh';
import { compactDate, dayMonth, formatKg, participationInfo, plural, shortBeach, todayIso } from '@/lib/domain';
import { colors, palette, radius, shadows, spacing, type } from '@/lib/theme';

const attended = (item: HistoryItem) => item.attendance === true;

// "As tuas limpezas": bilhetes empilhados, os que contam com o carimbo.
export default function CleanupsScreen() {
  const impact = useMyImpact();
  const history = useMyRegistrations();
  const { refreshing, onRefresh } = usePullToRefresh(() => Promise.all([impact.refetch(), history.refetch()]));
  const items = history.data?.items;
  const latest = items?.find((i) => attended(i) && i.campaign.endDate <= todayIso());
  const summary = impact.data ? `${plural(impact.data.campaignsCount, 'limpeza', 'limpezas')}, ${formatKg(impact.data.totalImpactWeightKg)} em grupo` : undefined;

  return (
    <Screen title="As tuas limpezas" subtitle={summary} fixed>
      {!items ? (
        history.isPending ? <Loading /> : <ErrorState error={history.error} onRetry={() => void onRefresh()} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (history.hasNextPage && !history.isFetchingNextPage) void history.fetchNextPage();
          }}
          ListHeaderComponent={
            <View style={{ gap: spacing.md, paddingBottom: items.length > 0 ? spacing.md : 0 }}>
              <OfflineNotice />
              {latest ? <StoryCard key={latest.campaign.id} campaignId={latest.campaign.id} /> : null}
              {items.some(attended) ? <YearCard item={items.find(attended)!} /> : null}
            </View>
          }
          ListEmptyComponent={
            <EmptyState title="Ainda não tens limpezas" message="As limpezas em que te inscreveres aparecem aqui." action={{ title: 'Procurar limpezas', onPress: () => router.dismissTo('/') }} />
          }
          ListFooterComponent={history.isFetchingNextPage ? <ActivityIndicator style={{ margin: spacing.lg }} /> : undefined}
          renderItem={({ item, index }) => <CleanupTicket item={item} last={index === items.length - 1} />}
        />
      )}
    </Screen>
  );
}

function CleanupTicket({ item, last }: { item: HistoryItem; last: boolean }) {
  const { campaign } = item;
  const info = participationInfo(item);
  const open = () => router.push(attended(item) && campaign.endDate <= todayIso() ? `/campaign/${campaign.id}/result` : `/campaign/${campaign.id}`);
  return (
    <PressableScale onPress={open} pressedScale={0.98} accessibilityRole="button" accessibilityLabel={`${campaign.title}, ${compactDate(campaign.startDate)}. ${info.label}`} style={[styles.ticket, !last && styles.overlapped]}>
      <View style={styles.clip}>
        <AwningBand height={24} pair={awningColors(campaign.title)} />
      </View>
      <View style={styles.row}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={type.label} numberOfLines={2}>
            {campaign.title}
          </Text>
          <Text style={styles.soft}>{compactDate(campaign.startDate)}</Text>
        </View>
        {attended(item) ? <Stamp /> : <Badge label={info.label} tone={info.tone} />}
      </View>
    </PressableScale>
  );
}

function StoryCard({ campaignId }: { campaignId: string }) {
  const { data: campaign } = useCampaign(campaignId);
  if (!campaign) return null;
  return (
    <Card color={palette.sky} style={{ gap: spacing.lg, borderRadius: radius.card }}>
      <View style={styles.row0}>
        <View style={{ flex: 1, gap: spacing.sm }}>
          <Text style={type.subheading}>A tua limpeza já tem história</Text>
          <Text style={type.small}>
            {shortBeach(campaign.beaches[0]?.name ?? campaign.title)}, {dayMonth(campaign.endDate)}
          </Text>
        </View>
        <Mascot size={80} stripes={[palette.white, palette.sand, palette.coral]} />
      </View>
      <Button title="Ver a retrospetiva" onPress={() => router.push(`/campaign/${campaignId}/story`)} />
    </Card>
  );
}

// O ano da última limpeza com presença.
function YearCard({ item }: { item: HistoryItem }) {
  const year = item.campaign.startDate.slice(0, 4);
  return (
    <Card color={palette.coral} onPress={() => router.push({ pathname: '/year', params: { year } })} label={`Ver o teu ${year} na praia`} style={{ borderRadius: radius.card }}>
      <Text style={type.subheading}>O teu {year} na praia</Text>
      <Text style={type.small}>Toca para veres o ano inteiro</Text>
    </Card>
  );
}

const OVERLAP = 28;

const styles = StyleSheet.create({
  list: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingBottom: 48 },
  ticket: { minHeight: 140, borderRadius: radius.card, borderCurve: 'continuous', backgroundColor: palette.white, boxShadow: shadows.elevated },
  overlapped: { marginBottom: -OVERLAP },
  clip: { borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, borderCurve: 'continuous', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.lg, paddingBottom: OVERLAP + spacing.lg },
  row0: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  soft: { ...type.small, color: colors.textSoft },
});
