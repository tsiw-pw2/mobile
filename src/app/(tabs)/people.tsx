import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';
import { keys, useUsers } from '@/api/queries';
import type { UserGroup } from '@/api/services';
import type { UserRow } from '@/api/types';
import { Screen } from '@/components/Screen';
import { useTabBarSpace } from '@/components/TabBar';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Avatar, Badge, Card, EmptyState, ErrorState, IconButton, Loading, OfflineNotice, SearchBar } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useDebounced } from '@/hooks/useDebounced';
import { usePullToRefresh, useRefreshOnFocus } from '@/hooks/useRefresh';
import { plural } from '@/lib/domain';
import { colors, CONTROL_HEIGHT, palette, spacing, type, type Tone } from '@/lib/theme';

const ALL = 'all';
const GROUPS: { key: UserGroup; label: string }[] = [
  { key: 'volunteer', label: 'Voluntários' },
  { key: 'organizer', label: 'Organizadores' },
  { key: 'admin', label: 'Administradores' },
  { key: 'blocked', label: 'Contas bloqueadas' },
];

function badgeOf(user: UserRow): { label: string; tone: Tone } | null {
  if (user.isBlocked) return { label: 'Bloqueada', tone: 'coral' };
  if (user.hasPendingRequest) return { label: 'Pedido', tone: 'sun' };
  if (user.role === 'admin') return { label: 'Admin.', tone: 'sky' };
  return user.role === 'organizer' ? { label: 'Organiza', tone: 'green' } : null;
}

export default function PeopleScreen() {
  const tray = useTray();
  const tabBar = useTabBarSpace();
  const keyboard = useKeyboardState((state) => (state.isVisible ? state.height : 0));
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<UserGroup | null>(null);
  const q = useDebounced(search.trim());
  const { data, error, isPending, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } = useUsers({ q: q || undefined, group: group ?? undefined });
  const { refreshing, onRefresh } = usePullToRefresh(refetch);
  useRefreshOnFocus([...keys.admin, 'users']);
  const bottom = keyboard > 0 ? keyboard + spacing.sm : tabBar + spacing.md;

  function chooseGroup() {
    tray.choose({
      title: 'Mostrar',
      selected: group ?? ALL,
      choices: [{ key: ALL, label: 'Toda a gente' }, ...GROUPS],
      onSelect: (key) => setGroup(GROUPS.find((g) => g.key === key)?.key ?? null),
    });
  }

  return (
    <Screen title="Pessoas" subtitle={GROUPS.find((g) => g.key === group)?.label} leading="none" fixed>
      {!data ? (
        isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <FlatList
          data={data.items}
          keyExtractor={(user) => user.id}
          contentContainerStyle={[styles.list, { paddingBottom: bottom + CONTROL_HEIGHT + spacing.xl }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
          }}
          ListHeaderComponent={<OfflineNotice />}
          ListEmptyComponent={
            q ? (
              <EmptyState title="Ninguém com esse nome" message="Confirma o nome ou procura pelo email." />
            ) : (
              <EmptyState title="Não há ninguém neste grupo" message="Muda o filtro para veres outras pessoas." />
            )
          }
          ListFooterComponent={isFetchingNextPage ? <ActivityIndicator style={{ margin: spacing.lg }} /> : undefined}
          renderItem={({ item }) => <Person user={item} />}
        />
      )}
      <View style={[styles.search, { bottom }]}>
        <View style={{ flex: 1 }}>
          <SearchBar value={search} onChangeText={setSearch} placeholder="Nome ou email" />
        </View>
        <IconButton icon="sliders-horizontal" label="Filtrar pessoas" elevated size={CONTROL_HEIGHT} onPress={chooseGroup} />
      </View>
    </Screen>
  );
}

function Person({ user }: { user: UserRow }) {
  const mine = useAuth().profile?.id === user.id;
  const badge = badgeOf(user);
  const detail = mine ? 'A tua conta' : user.hasPendingRequest ? 'Quer organizar' : plural(user.attendedCount, 'limpeza', 'limpezas');
  return (
    <Card onPress={() => router.push(`/people/${user.id}`)} label={[user.name, detail, badge?.label].filter(Boolean).join(', ')} style={styles.row}>
      <Avatar name={user.name} color={user.isBlocked ? palette.neutral200 : user.role === 'organizer' ? palette.green : user.hasPendingRequest ? palette.sky : undefined} />
      <View style={{ flex: 1 }}>
        <Text style={type.bodyMedium} numberOfLines={1}>
          {user.name}
        </Text>
        <Text style={[type.small, { color: colors.textSoft }]}>{detail}</Text>
      </View>
      {badge ? <Badge {...badge} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, gap: spacing.sm, paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  search: { position: 'absolute', left: spacing.lg, right: spacing.lg, flexDirection: 'row', gap: spacing.sm },
});
