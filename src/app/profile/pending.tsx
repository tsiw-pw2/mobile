import { FlatList, RefreshControl, StyleSheet } from 'react-native';
import { usePendingCollections, useSendPending } from '@/api/queries';
import { PendingCollectionCard } from '@/components/PendingCollectionCard';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Button, EmptyState, ErrorState, Loading } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { usePullToRefresh } from '@/hooks/useRefresh';
import { colors, spacing } from '@/lib/theme';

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
        void tray.warn({ title: 'Sem ligação', message: 'As recolhas continuam guardadas e seguem quando a ligação voltar.' });
      } else {
        void tray.warn({
          title: sent > 0 ? 'Enviadas em parte' : 'Não foram aceites',
          message: 'Vê o motivo em cada recolha. Se não a conseguires resolver, apaga-a.',
        });
      }
    } catch (e) {
      tray.error(e);
    }
  }

  if (isPending) return <Loading />;
  if (!items) return <ErrorState error={error} onRetry={() => void refetch()} />;

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      ListHeaderComponent={
        items.length > 0 ? (
          <Text style={styles.note}>Guardadas neste telemóvel. São enviadas sozinhas quando houver ligação.</Text>
        ) : undefined
      }
      ListEmptyComponent={
        <EmptyState icon="checkmark-circle-outline" title="Nada por enviar" message="As recolhas registadas sem ligação aparecem aqui." />
      }
      ListFooterComponent={
        items.length > 0 ? <Button title="Enviar agora" icon="cloud-upload-outline" onPress={sendNow} loading={send.isPending} /> : undefined
      }
      renderItem={({ item }) => <PendingCollectionCard item={item} showCampaign />}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  note: { fontSize: 13, color: colors.textSoft },
});
