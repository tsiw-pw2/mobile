import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/components/Text';
import { useBeaches } from '@/api/queries';
import type { Beach } from '@/api/types';
import { Card, EmptyState, ErrorState, ListItem, Loading, OfflineNotice } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useDebounced } from '@/hooks/useDebounced';
import { useHeaderAddButton } from '@/hooks/useHeaderAddButton';
import { usePullToRefresh } from '@/hooks/useRefresh';
import { canManage, districtLabel } from '@/lib/domain';
import { colors, palette, radius, spacing } from '@/lib/theme';

export default function BeachesScreen() {
  const manages = canManage(useAuth().profile);
  useHeaderAddButton('Nova praia', '/beach/new');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const { data, error, isPending, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } = useBeaches(q || undefined);
  const { refreshing, onRefresh } = usePullToRefresh(refetch);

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
            accessibilityLabel="Pesquisar por praia ou concelho"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            clearButtonMode="while-editing"
          />
        </View>
      </View>
      {isPending ? (
        <Loading />
      ) : !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <FlatList
          data={data.items}
          keyExtractor={(b) => b.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
          }}
          ListHeaderComponent={<OfflineNotice />}
          ListEmptyComponent={
            q ? (
              <EmptyState icon="search-outline" title="Nenhuma praia encontrada" message="Experimenta outro nome ou concelho." />
            ) : (
              <EmptyState icon="umbrella-outline" title="Ainda não há praias" />
            )
          }
          ListFooterComponent={isFetchingNextPage ? <ActivityIndicator style={{ margin: spacing.lg }} /> : undefined}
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
                {manages ? (
                  <Pressable
                    onPress={() => router.push(`/beach/${item.id}`)}
                    hitSlop={11}
                    style={{ marginRight: spacing.sm }}
                    accessibilityRole="button"
                    accessibilityLabel={`Editar ${item.name}`}
                  >
                    <Ionicons name="create-outline" size={22} color={colors.primary} />
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => openInMaps(item)}
                  hitSlop={11}
                  accessibilityRole="link"
                  accessibilityLabel={`Abrir ${item.name} no mapa`}
                >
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
