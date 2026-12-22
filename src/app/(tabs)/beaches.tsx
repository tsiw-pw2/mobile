import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/components/Text';
import { listBeaches } from '@/api/services';
import type { Beach } from '@/api/types';
import { Card, EmptyState, ErrorState, ListItem, Loading } from '@/components/ui';
import { districtLabel, errorMessage } from '@/lib/domain';
import { colors, palette, radius, spacing } from '@/lib/theme';

const PAGE_SIZE = 20;

export default function BeachesScreen() {
  const [items, setItems] = useState<Beach[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 350);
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
        const result = await listBeaches({ page: nextPage, pageSize: PAGE_SIZE, q: q || undefined });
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
    [q],
  );

  useEffect(() => {
    void load(1, 'initial');
  }, [load]);

  // Abrir a praia na app de mapas do dispositivo.
  function openInMaps(b: Beach) {
    void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${b.latitude},${b.longitude}`);
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.searchWrap}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Pesquisar por praia ou concelho"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            clearButtonMode="while-editing"
          />
        </View>
      </View>
      {loading ? (
        <Loading />
      ) : error && items.length === 0 ? (
        <ErrorState message={error} onRetry={() => load(1, 'initial')} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(b) => b.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(1, 'refresh')} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (items.length < total && !loadingMore) void load(page + 1, 'more');
          }}
          ListEmptyComponent={<EmptyState icon="umbrella-outline" title="Nenhuma praia encontrada" />}
          ListFooterComponent={loadingMore ? <ActivityIndicator style={{ margin: spacing.lg }} /> : undefined}
          renderItem={({ item, index }) => (
            <ListItem index={index}>
              <Card style={styles.row}>
                <View style={styles.icon}>
                  <Ionicons name="umbrella-outline" size={18} color={palette.neutral700} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.sub}>
                    {item.municipality} · {districtLabel(item.district)}
                  </Text>
                </View>
                <Pressable onPress={() => openInMaps(item)} hitSlop={10} accessibilityLabel="Abrir no mapa">
                  <Ionicons name="navigate-outline" size={22} color={colors.primary} />
                </Pressable>
              </Card>
            </ListItem>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  searchWrap: { backgroundColor: colors.surface, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 16, color: colors.text },
  list: { padding: spacing.lg, gap: spacing.sm, flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  icon: { width: 36, height: 36, borderRadius: 8, backgroundColor: palette.neutral100, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '600', color: colors.text },
  sub: { fontSize: 13, color: colors.textSoft, marginTop: 2 },
});
