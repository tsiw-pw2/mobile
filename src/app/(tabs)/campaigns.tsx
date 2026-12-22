import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { keys, useAllBeaches, useCampaigns } from '@/api/queries';
import type { CampaignScope } from '@/api/services';
import type { CampaignListItem, CampaignStatusKey } from '@/api/types';
import { MiniAwning } from '@/components/Awning';
import { Screen } from '@/components/Screen';
import { useTabBarSpace } from '@/components/TabBar';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Badge, Card, Chip, EmptyState, ErrorState, IconButton, Loading, OfflineNotice, SearchBar } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useDebounced } from '@/hooks/useDebounced';
import { usePullToRefresh, useRefreshOnFocus } from '@/hooks/useRefresh';
import { DATE_FILTERS, dateFilterRange, type DateFilterKey } from '@/lib/dateFilters';
import { CAMPAIGN_STATUSES, canManage, compactDate, districtCodeFromLabel, districtLabel, DISTRICTS, plural, statusInfo } from '@/lib/domain';
import { toIsoDay } from '@/lib/presence';
import { colors, spacing, type } from '@/lib/theme';

const ALL = 'all';
// Versões curtas para o filtro caber numa linha.
const SHORT_STATUS: Partial<Record<CampaignStatusKey, string>> = {
  aberta_inscricoes: 'Abertas',
  encerrada_inscricoes: 'Encerradas',
};

const SCOPES: { key: CampaignScope; label: string }[] = [
  { key: 'all', label: 'Todas' },
  { key: 'mine', label: 'As minhas' },
];

export default function CampaignsScreen() {
  const tray = useTray();
  const { profile } = useAuth();
  const tabBar = useTabBarSpace();
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<CampaignScope>('all');
  const [status, setStatus] = useState<CampaignStatusKey | null>(null);
  const [district, setDistrict] = useState<string | null>(null);
  const [beachId, setBeachId] = useState<string | null>(null);
  const [dates, setDates] = useState<DateFilterKey | null>(null);
  const beaches = useAllBeaches().data;
  const beach = beaches?.find((b) => b.id === beachId);
  const q = useDebounced(search.trim());
  const { data, error, isPending, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } = useCampaigns({
    q: q || undefined,
    status: status ?? undefined,
    scope,
    district: district ?? undefined,
    beach: beachId ?? undefined,
    ...(dates ? dateFilterRange(dates) : {}),
  });
  const { refreshing, onRefresh } = usePullToRefresh(refetch);
  // Atualizar ao voltar ao separador (ex.: inscrições feitas noutro telemóvel).
  useRefreshOnFocus([...keys.campaigns, 'list']);
  const filtered = q !== '' || status != null || scope !== 'all' || district != null || beachId != null || dates != null;

  function chooseStatus() {
    tray.choose({
      title: 'Estado',
      selected: status ?? ALL,
      choices: [{ key: ALL, label: 'Todos os estados' }, ...CAMPAIGN_STATUSES.map((s) => ({ key: s.key, label: s.label }))],
      onSelect: (key) => setStatus(CAMPAIGN_STATUSES.find((s) => s.key === key)?.key ?? null),
    });
  }

  function chooseDistrict() {
    // Só os distritos com praias; sem essa lista, mostramos todos.
    const codes = beaches ? new Set(beaches.map((b) => districtCodeFromLabel(b.district))) : null;
    tray.choose({
      title: 'Distrito',
      selected: district ?? ALL,
      choices: [
        { key: ALL, label: 'Todos os distritos' },
        ...DISTRICTS.filter((d) => !codes || codes.has(d.code)).map((d) => ({ key: d.code, label: d.label })),
      ],
      onSelect: (key) => {
        const next = key === ALL ? null : key;
        setDistrict(next);
        // Uma praia de outro distrito nunca daria resultados.
        if (next && beach && districtCodeFromLabel(beach.district) !== next) setBeachId(null);
      },
    });
  }

  function chooseBeach() {
    const options = (beaches ?? []).filter((b) => !district || districtCodeFromLabel(b.district) === district);
    tray.choose({
      title: 'Praia',
      selected: beachId ?? ALL,
      // Pode haver praias com o mesmo nome: o concelho distingue-as.
      choices: [{ key: ALL, label: 'Todas as praias' }, ...options.map((b) => ({ key: b.id, label: `${b.name}, ${b.municipality}` }))],
      onSelect: (key) => setBeachId(key === ALL ? null : key),
    });
  }

  function chooseDates() {
    tray.choose({
      title: 'Data',
      selected: dates ?? ALL,
      choices: [{ key: ALL, label: 'Qualquer data' }, ...DATE_FILTERS],
      onSelect: (key) => setDates(DATE_FILTERS.find((d) => d.key === key)?.key ?? null),
    });
  }

  return (
    <Screen
      title="Campanhas"
      leading="none"
      fixed
      right={canManage(profile) ? <IconButton icon="plus" label="Nova campanha" onPress={() => router.push('/campaign/new')} /> : undefined}
    >
      <View style={styles.search}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Nome da campanha" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={styles.filters}>
        {SCOPES.map((s) => (
          <Chip key={s.key} label={s.label} selected={scope === s.key} onPress={() => setScope(s.key)} />
        ))}
        <Chip label={status ? (SHORT_STATUS[status] ?? statusInfo(status).label) : 'Estado'} selected={status != null} onPress={chooseStatus} dropdown />
        <Chip label={DATE_FILTERS.find((d) => d.key === dates)?.label ?? 'Data'} selected={dates != null} onPress={chooseDates} dropdown />
        <Chip label={district ? districtLabel(district) : 'Distrito'} selected={district != null} onPress={chooseDistrict} dropdown />
        <Chip label={beach?.name ?? 'Praia'} selected={beachId != null} onPress={chooseBeach} dropdown />
      </ScrollView>

      {!data ? (
        isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <FlatList
          data={data.items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: tabBar + spacing.xl }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
          }}
          ListHeaderComponent={
            data.items.length > 0 ? (
              <View style={{ gap: spacing.md }}>
                <OfflineNotice />
                <Text style={styles.soft}>{plural(data.total, 'campanha', 'campanhas')}</Text>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            filtered ? (
              <EmptyState title="Nada com esses filtros" message="Experimenta mudar os filtros ou o nome." />
            ) : (
              <EmptyState title="Ainda não há campanhas" message="Quando houver limpezas marcadas, aparecem aqui." />
            )
          }
          ListFooterComponent={isFetchingNextPage ? <ActivityIndicator style={{ margin: spacing.lg }} /> : undefined}
          renderItem={({ item }) => <CampaignCard item={item} />}
        />
      )}
    </Screen>
  );
}

function CampaignCard({ item }: { item: CampaignListItem }) {
  const status = statusInfo(item.statusKey);
  const [start, end] = [toIsoDay(item.startDate), toIsoDay(item.endDate)];
  return (
    <Card onPress={() => router.push(`/campaign/${item.id}`)} label={`${item.title}, ${compactDate(start)}, ${status.label}`} style={styles.card}>
      <MiniAwning name={item.beach.split(', ')[0]} size={48} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={type.bodyMedium} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.soft}>{start === end ? compactDate(start) : `${compactDate(start)} a ${compactDate(end)}`}</Text>
        <Text style={styles.soft} numberOfLines={1}>
          {item.beach}
        </Text>
        <Badge label={status.label} tone={status.tone} style={{ alignSelf: 'flex-start', marginTop: spacing.xs }} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', paddingHorizontal: spacing.lg },
  filters: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  list: { flexGrow: 1, gap: spacing.sm, paddingHorizontal: spacing.lg },
  card: { flexDirection: 'row', gap: spacing.lg },
  soft: { ...type.small, color: colors.textSoft },
});
