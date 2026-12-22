import { FlatList, RefreshControl, StyleSheet } from 'react-native';
import { usePendingCollections, useSendPending } from '@/api/queries';
import { PendingCollectionCard } from '@/components/PendingCollectionCard';
import { Screen } from '@/components/Screen';
import { useTray } from '@/components/Tray';
import { Button, EmptyState, ErrorState, Loading } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { usePullToRefresh } from '@/hooks/useRefresh';
import { spacing } from '@/lib/theme';

const TITLE = 'Pesos por enviar';

export default function PendingScreen() {
  const userId = useAuth().profile?.id ?? '';
  const tray = useTray();
  const { data: items, error, isPending, refetch } = usePendingCollections(userId);
  const send = useSendPending(userId);
  const { refreshing, onRefresh } = usePullToRefresh(refetch);

  async function sendNow() {
    try {
      const sent = await send.mutateAsync(true);
      const left = (await refetch()).data ?? [];
      if (left.length === 0) {
        void tray.success({ title: 'Tudo enviado' });
      } else if (left.some((item) => !item.error)) {
        void tray.warn({ title: 'Sem ligação', message: 'Os pesos continuam guardados e seguem quando a ligação voltar.' });
      } else {
        void tray.warn({
          title: sent > 0 ? 'Enviados em parte' : 'Não foram aceites',
          message: 'Vê o motivo em cada um. Se não o conseguires resolver, apaga-o.',
        });
      }
    } catch (e) {
      tray.error(e);
    }
  }

  if (!items) return <Screen title={TITLE}>{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;

  return (
    <Screen
      title={TITLE}
      subtitle={items.length > 0 ? 'Guardados neste telemóvel. Seguem sozinhos quando houver ligação.' : null}
      fixed
      footer={items.length > 0 ? <Button title="Enviar agora" onPress={() => void sendNow()} loading={send.isPending} /> : null}
    >
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      ListEmptyComponent={<EmptyState mood="happy" title="Nada por enviar" message="Os pesos registados sem ligação aparecem aqui." />}
      renderItem={({ item }) => <PendingCollectionCard item={item} showCampaign />}
    />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: spacing.lg, gap: spacing.md, flexGrow: 1 },
});
