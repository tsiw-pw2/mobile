import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { keys, useAllBeaches, useCampaigns, usePublicMap } from '@/api/queries';
import type { CampaignStatusKey } from '@/api/types';
import { CampaignListCard } from '@/components/CampaignCards';
import { CampaignFilters, filterLabels, NO_FILTERS } from '@/components/CampaignFilters';
import { Screen } from '@/components/Screen';
import { useTabBarSpace } from '@/components/TabBar';
import { Text } from '@/components/Text';
import { Chip, EmptyState, ErrorState, IconButton, Loading, OfflineNotice, SearchBar } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useDebounced } from '@/hooks/useDebounced';
import { usePullToRefresh, useRefreshOnFocus } from '@/hooks/useRefresh';
import { dateFilterRange } from '@/lib/dateFilters';
import { canManage, plural } from '@/lib/domain';
import { colors, CONTROL_HEIGHT, palette, spacing, type } from '@/lib/theme';

// Botões de estado, por esta ordem. "Todas" fica à frente, mas a página abre nas que aceitam inscrições.
const STATES: { key: CampaignStatusKey | null; label: string }[] = [
  { key: null, label: 'Todas' },
  { key: 'aberta_inscricoes', label: 'Abertas' },
  { key: 'em_progresso', label: 'Em progresso' },
  { key: 'encerrada_inscricoes', label: 'Encerradas' },
  { key: 'planeada', label: 'Planeadas' },
  { key: 'concluida', label: 'Concluídas' },
  { key: 'cancelada', label: 'Canceladas' },
];
// Nestes interessa a mais próxima primeiro; nos outros, a mais recente.
const SOONEST_FIRST = new Set<CampaignStatusKey | null>(['aberta_inscricoes', 'em_progresso', 'encerrada_inscricoes', 'planeada']);

export default function CampaignsScreen() {
  const client = useQueryClient();
  const { profile } = useAuth();
  const tabBar = useTabBarSpace();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<CampaignStatusKey | null>('aberta_inscricoes');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const beaches = useAllBeaches().data;
  const active = filterLabels(filters, beaches);
  const q = useDebounced(search.trim());
  const filtered = q !== '' || active.length > 0;
  const { data, error, isPending, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } = useCampaigns({
    q: q || undefined,
    status: status ?? undefined,
    soonestFirst: SOONEST_FIRST.has(status),
    scope: filters.mine ? 'mine' : 'all',
    district: filters.district ?? undefined,
    beach: filters.beachId ?? undefined,
    ...(filters.dates ? dateFilterRange(filters.dates) : {}),
  });
  const pins = usePublicMap().data?.pins;
  const { refreshing, onRefresh } = usePullToRefresh(() => Promise.all([refetch(), client.invalidateQueries({ queryKey: keys.publicMap })]));
  // Atualizar ao voltar ao separador (ex.: inscrições feitas noutro telemóvel).
  useRefreshOnFocus([...keys.campaigns, 'list']);
  useRefreshOnFocus(keys.publicMap);

  return (
    <Screen
      title="Limpezas"
      leading="none"
      fixed
      right={canManage(profile) ? <IconButton icon="plus" label="Nova limpeza" onPress={() => router.push('/campaign/new')} /> : undefined}
    >
      <View style={styles.search}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Nome da limpeza" />
        <View>
          <IconButton
            icon="sliders-horizontal"
            label={active.length > 0 ? `Filtros: ${active.join(', ')}` : 'Filtros'}
            elevated
            size={CONTROL_HEIGHT}
            onPress={() => {
              Keyboard.dismiss();
              setShowFilters(true);
            }}
          />
          {active.length > 0 ? (
            <View style={styles.count} pointerEvents="none">
              <Text style={styles.countText}>{active.length}</Text>
            </View>
          ) : null}
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.strip} contentContainerStyle={styles.states}>
        {STATES.map((s) => (
          <Chip key={s.label} label={s.label} selected={status === s.key} onPress={() => setStatus(s.key)} />
        ))}
      </ScrollView>

      {!data ? (
        isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <FlatList
          // Outro estado ou filtro é outra lista: começa no topo.
          key={[status, ...Object.values(filters)].join()}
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
            <View style={{ gap: spacing.md }}>
              <OfflineNotice />
              {data.items.length > 0 ? <Text style={styles.soft}>{[plural(data.total, 'limpeza', 'limpezas'), ...active].join(', ')}</Text> : null}
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              title={filtered ? 'Nada com esses filtros' : status ? 'Nenhuma limpeza neste estado' : 'Ainda não há limpezas'}
              message={filtered ? 'Experimenta mudar o estado, os filtros ou o nome.' : status ? 'Escolhe outro estado para veres mais limpezas.' : 'As novas limpezas aparecem aqui.'}
              action={active.length > 0 ? { title: 'Limpar filtros', onPress: () => setFilters(NO_FILTERS) } : status ? { title: 'Ver em todos os estados', onPress: () => setStatus(null) } : undefined}
            />
          }
          ListFooterComponent={isFetchingNextPage ? <ActivityIndicator style={{ margin: spacing.lg }} /> : undefined}
          renderItem={({ item }) => <CampaignListCard item={item} pin={pins?.find((p) => p.campaignId === item.id)} />}
        />
      )}
      <CampaignFilters
        open={showFilters}
        onClose={() => setShowFilters(false)}
        value={filters}
        onChange={setFilters}
        beaches={beaches}
        resultLabel={!data ? 'Ver limpezas' : data.total === 0 ? 'Nenhuma limpeza' : `Ver ${plural(data.total, 'limpeza', 'limpezas')}`}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg },
  count: { position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.neutral900 },
  countText: { ...type.smallMedium, fontSize: 12, lineHeight: 16, color: palette.white },
  strip: { flexGrow: 0, flexShrink: 0 },
  states: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  list: { flexGrow: 1, gap: spacing.sm, paddingHorizontal: spacing.lg },
  soft: { ...type.small, color: colors.textSoft },
});
