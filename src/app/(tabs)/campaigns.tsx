import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/components/Text';
import { listCampaigns, type CampaignScope } from '@/api/services';
import type { CampaignListItem, CampaignStatusKey } from '@/api/types';
import { PresenceButton } from '@/components/PresenceButton';
import { useTray } from '@/components/Tray';
import { Badge, Card, Chip, EmptyState, ErrorState, InfoRow, ListItem, Loading } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { CAMPAIGN_STATUSES, canManage, errorMessage, statusInfo } from '@/lib/domain';
import { colors, radius, spacing, tones } from '@/lib/theme';

const PAGE_SIZE = 10;
const ALL_STATUSES = 'all';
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
  const { profile } = useAuth();
  const tray = useTray();
  const navigation = useNavigation();
  const [items, setItems] = useState<CampaignListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [scope, setScope] = useState<CampaignScope>('all');
  const [status, setStatus] = useState<CampaignStatusKey | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  // Organizadores e administradores têm também o botão "Nova campanha" no cabeçalho.
  useLayoutEffect(() => {
    if (!canManage(profile)) return;
    navigation.setOptions({
      headerRight: () => (
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push('/campaign/new')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Nova campanha"
          >
            <Ionicons name="add-circle" size={28} color={colors.primary} />
          </Pressable>
          <PresenceButton />
        </View>
      ),
    });
  }, [navigation, profile]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(
    async (nextPage: number, mode: 'initial' | 'refresh' | 'more') => {
      const id = ++requestId.current;
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      if (mode === 'more') setLoadingMore(true);
      setError(null);
      try {
        const result = await listCampaigns({
          page: nextPage,
          pageSize: PAGE_SIZE,
          q: debouncedSearch || undefined,
          status: status ? [status] : undefined,
          scope,
        });
        if (id !== requestId.current) return;
        setItems((prev) => (nextPage === 1 ? result.items : [...prev, ...result.items]));
        setTotal(result.total);
        setPage(nextPage);
      } catch (e) {
        if (id === requestId.current) setError(errorMessage(e));
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setRefreshing(false);
          setLoadingMore(false);
        }
      }
    },
    [debouncedSearch, status, scope],
  );

  // Recarregar ao voltar ao separador (ex.: depois de criar uma campanha ou de se inscrever).
  useFocusEffect(
    useCallback(() => {
      void load(1, 'initial');
    }, [load]),
  );

  const hasMore = items.length < total;

  function chooseStatus() {
    tray.choose({
      title: 'Estado da campanha',
      selected: status ?? ALL_STATUSES,
      choices: [
        { key: ALL_STATUSES, label: 'Todos os estados' },
        ...CAMPAIGN_STATUSES.map((s) => ({ key: s.key, label: s.label, color: tones[s.tone].fg })),
      ],
      onSelect: (key) => setStatus(CAMPAIGN_STATUSES.find((s) => s.key === key)?.key ?? null),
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
      </View>

      {loading ? (
        <Loading />
      ) : error && items.length === 0 ? (
        <ErrorState message={error} onRetry={() => load(1, 'initial')} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(1, 'refresh')} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasMore && !loadingMore && !loading) void load(page + 1, 'more');
          }}
          ListHeaderComponent={<Text style={styles.count}>{total} campanhas</Text>}
          ListEmptyComponent={
            <EmptyState icon="search-outline" title="Sem resultados" message="Experimenta mudar os filtros." />
          }
          ListFooterComponent={loadingMore ? <ActivityIndicator style={{ margin: spacing.lg }} /> : undefined}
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
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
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
  statusFilter: { flex: 1, alignItems: 'flex-end' },
  list: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  count: { color: colors.muted, fontSize: 13 },
  cardTitle: { fontSize: 17, fontWeight: '600', color: colors.text, marginTop: spacing.sm, marginBottom: 2 },
});
