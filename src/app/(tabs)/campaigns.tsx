import { Ionicons } from '@expo/vector-icons';
import { router, useNavigation } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/components/Text';
import { keys, useCampaigns } from '@/api/queries';
import type { CampaignScope } from '@/api/services';
import type { CampaignListItem, CampaignStatusKey } from '@/api/types';
import { PresenceButton } from '@/components/PresenceButton';
import { useTray } from '@/components/Tray';
import { Badge, Card, Chip, EmptyState, ErrorState, InfoRow, ListItem, Loading, OfflineNotice } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useDebounced } from '@/hooks/useDebounced';
import { usePullToRefresh, useRefreshOnFocus } from '@/hooks/useRefresh';
import { CAMPAIGN_STATUSES, canManage, statusInfo } from '@/lib/domain';
import { colors, radius, spacing, tones } from '@/lib/theme';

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
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<CampaignScope>('all');
  const [status, setStatus] = useState<CampaignStatusKey | null>(null);
  const q = useDebounced(search.trim());
  const { data, error, isPending, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } = useCampaigns({
    q: q || undefined,
    status: status ?? undefined,
    scope,
  });
  const { refreshing, onRefresh } = usePullToRefresh(refetch);
  // Atualizar ao voltar ao separador (ex.: inscrições feitas noutro telemóvel).
  useRefreshOnFocus([...keys.campaigns, 'list']);
  const filtered = q !== '' || status != null || scope !== 'all';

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
