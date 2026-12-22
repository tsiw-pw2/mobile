import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/components/Text';
import { keys, useAllBeaches, useCampaigns } from '@/api/queries';
import type { CampaignScope } from '@/api/services';
import type { CampaignListItem, CampaignStatusKey } from '@/api/types';
import { useTray } from '@/components/Tray';
import { Badge, Card, Chip, EmptyState, ErrorState, InfoRow, ListItem, Loading, OfflineNotice } from '@/components/ui';
import { useDebounced } from '@/hooks/useDebounced';
import { useHeaderAddButton } from '@/hooks/useHeaderAddButton';
import { usePullToRefresh, useRefreshOnFocus } from '@/hooks/useRefresh';
import { DATE_FILTERS, dateFilterRange, type DateFilterKey } from '@/lib/dateFilters';
import { CAMPAIGN_STATUSES, districtCodeFromLabel, districtLabel, DISTRICTS, statusInfo } from '@/lib/domain';
import { colors, radius, spacing, tones } from '@/lib/theme';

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

  useHeaderAddButton('Nova campanha', '/campaign/new');

  function chooseStatus() {
    tray.choose({
      title: 'Estado da campanha',
      selected: status ?? ALL,
      choices: [
        { key: ALL, label: 'Todos os estados' },
        ...CAMPAIGN_STATUSES.map((s) => ({ key: s.key, label: s.label, color: tones[s.tone].fg })),
      ],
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
      choices: [
        { key: ALL, label: 'Todas as praias' },
        // Pode haver praias com o mesmo nome: o concelho distingue-as.
        ...options.map((b) => ({ key: b.id, label: `${b.name} · ${b.municipality}` })),
      ],
      onSelect: (key) => setBeachId(key === ALL ? null : key),
    });
  }

  function chooseDates() {
    tray.choose({
      title: 'Data de início',
      selected: dates ?? ALL,
      choices: [{ key: ALL, label: 'Qualquer data' }, ...DATE_FILTERS],
      onSelect: (key) => setDates(DATE_FILTERS.find((d) => d.key === key)?.key ?? null),
    });
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.filters}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Pesquisar campanhas"
            accessibilityLabel="Pesquisar campanhas"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>
        <View style={styles.chips}>
          {SCOPES.map((s) => (
            <Chip key={s.key} label={s.label} selected={scope === s.key} onPress={() => setScope(s.key)} />
          ))}
          <View style={styles.statusFilter}>
            <Chip label={status ? (SHORT_STATUS[status] ?? statusInfo(status).label) : 'Estado'} selected={status != null} onPress={chooseStatus} dropdown />
          </View>
        </View>
        <View style={[styles.chips, styles.moreFilters]}>
          <Chip label={district ? districtLabel(district) : 'Distrito'} selected={district != null} onPress={chooseDistrict} dropdown />
          <Chip label={beach?.name ?? 'Praia'} selected={beachId != null} onPress={chooseBeach} dropdown />
          <Chip label={DATE_FILTERS.find((d) => d.key === dates)?.label ?? 'Data'} selected={dates != null} onPress={chooseDates} dropdown />
        </View>
      </View>

      {isPending ? (
        <Loading />
      ) : !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <FlatList
          data={data.items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
          }}
          ListHeaderComponent={
            <>
              <OfflineNotice />
              <Text style={styles.count}>{data.total} campanhas</Text>
            </>
          }
          ListEmptyComponent={
            filtered ? (
              <EmptyState icon="search-outline" title="Sem resultados" message="Experimenta mudar os filtros." />
            ) : (
              <EmptyState icon="calendar-outline" title="Ainda não há campanhas" message="Volta mais tarde para veres novas limpezas de praia." />
            )
          }
          ListFooterComponent={isFetchingNextPage ? <ActivityIndicator style={{ margin: spacing.lg }} /> : undefined}
          renderItem={({ item, index }) => (
            <ListItem index={index}>
              <CampaignCard item={item} />
            </ListItem>
          )}
        />
      )}
    </View>
  );
}

function CampaignCard({ item }: { item: CampaignListItem }) {
  const status = statusInfo(item.statusKey);
  const dates = item.startDate === item.endDate ? item.startDate : `${item.startDate} – ${item.endDate}`;
  return (
    <Card onPress={() => router.push(`/campaign/${item.id}`)}>
      <Badge label={status.label} tone={status.tone} />
      <Text style={styles.cardTitle}>{item.title}</Text>
      <InfoRow icon="calendar-outline" text={dates} />
      <InfoRow icon="location-outline" text={`${item.beach} · ${item.municipality}`} />
    </Card>
  );
}

const styles = StyleSheet.create({
  filters: { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border, paddingTop: spacing.md },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 16, color: colors.text },
  chips: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  moreFilters: { paddingTop: 0, flexWrap: 'wrap' },
  statusFilter: { flex: 1, alignItems: 'flex-end' },
  list: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  count: { color: colors.muted, fontSize: 13 },
  cardTitle: { fontSize: 17, fontWeight: '600', color: colors.text, marginTop: spacing.sm, marginBottom: 2 },
});
