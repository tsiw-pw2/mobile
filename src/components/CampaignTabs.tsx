import type { UseInfiniteQueryResult } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useComments, useDeleteWasteCollection, usePostComment, useSetCommentVisibility, useWasteCollections } from '@/api/queries';
import type { CampaignDetails, Comment, WasteCollection } from '@/api/types';
import { CampaignPhotos } from '@/components/CampaignPhotos';
import { MiniAwning } from '@/components/Awning';
import { PendingCollectionCard } from '@/components/PendingCollectionCard';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { Text, TextInput } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Avatar, Button, Card, IconButton } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useEndReached } from '@/hooks/useEndReached';
import { usePendingWeights } from '@/hooks/usePendingWeights';
import { campaignHasStarted, errorMessage, formatDateTime, formatKg, placeLabel } from '@/lib/domain';
import { colors, spacing, type } from '@/lib/theme';

export type CampaignTab = 'comments' | 'collections' | 'beaches';

// O que está ligado à campanha. A API diz, por `permissions`, o que cada pessoa pode ver.
export function CampaignTabs({ campaign, initial }: { campaign: CampaignDetails; initial?: CampaignTab }) {
  const { permissions } = campaign;
  const [chosen, setChosen] = useState<CampaignTab | undefined>(initial);
  const tabs: { key: CampaignTab; label: string }[] = [
    ...(permissions.comments ? [{ key: 'comments' as const, label: 'Comentários' }] : []),
    ...(permissions.collections ? [{ key: 'collections' as const, label: 'Recolhas' }] : []),
    { key: 'beaches', label: campaign.beaches.length === 1 ? 'Praia' : `Praias (${campaign.beaches.length})` },
  ];
  // Se o separador aberto deixar de ser permitido (ex.: inscrição cancelada), abre o primeiro.
  const tab = tabs.find((t) => t.key === chosen)?.key ?? tabs[0].key;

  return (
    <View style={{ marginTop: spacing.xl }}>
      <SegmentedTabs tabs={tabs} selected={tab} onSelect={setChosen} />
      {tab === 'comments' ? <CommentsTab campaign={campaign} isManager={permissions.manage} /> : null}
      {tab === 'collections' ? <CollectionsTab campaignId={campaign.id} canDelete={permissions.manage} started={campaignHasStarted(campaign)} /> : null}
      {tab === 'beaches' ? <BeachesTab campaign={campaign} /> : null}
    </View>
  );
}

// --- Estados comuns às listas dos separadores ---

type ListQuery<T> = UseInfiniteQueryResult<{ items: T[]; total: number }, Error>;

function ListState<T>({ list, emptyText }: { list: ListQuery<T>; emptyText: string }) {
  if (list.isPending) return <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.text} />;
  if (!list.data) {
    return (
      <>
        <Text style={styles.error}>{errorMessage(list.error)}</Text>
        <Button title="Tentar outra vez" small variant="secondary" onPress={() => void list.refetch()} style={{ alignSelf: 'center' }} />
      </>
    );
  }
  if (list.data.items.length === 0) return <Text style={styles.empty}>{emptyText}</Text>;
  return null;
}

// Estes separadores vivem dentro do scroll da campanha: a página seguinte pede-se quando ele chega perto do fim.
function LoadMore<T>({ list }: { list: ListQuery<T> }) {
  const { hasNextPage, isFetching, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = list;
  const loadNext = useCallback(() => {
    // Depois de uma falha, só volta a tentar com o botão.
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage();
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage]);
  useEndReached(loadNext);

  if (isFetchingNextPage) return <ActivityIndicator color={colors.text} accessibilityLabel="A carregar mais" />;
  if (!isFetchNextPageError) return null;
  return <Button title="Tentar outra vez" small variant="secondary" onPress={() => void fetchNextPage()} style={{ alignSelf: 'center' }} />;
}

// --- Praias ---

function BeachesTab({ campaign }: { campaign: CampaignDetails }) {
  if (campaign.beaches.length === 0) return <Text style={styles.empty}>Sem praias associadas.</Text>;
  return (
    <View style={styles.list}>
      {campaign.beaches.map((b) => (
        <Card key={b.id} style={styles.row}>
          <MiniAwning name={b.name} size={36} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{b.name}</Text>
            <Text style={styles.rowSub}>{[b.parish, placeLabel(b)].filter(Boolean).join(', ')}</Text>
          </View>
        </Card>
      ))}
    </View>
  );
}

// --- Recolhas ---

function CollectionsTab({ campaignId, canDelete, started }: { campaignId: string; canDelete: boolean; started: boolean }) {
  const tray = useTray();
  const list = useWasteCollections(campaignId);
  const pending = usePendingWeights(campaignId).items;
  const deleteCollection = useDeleteWasteCollection();

  function remove(item: WasteCollection) {
    void tray.ask({
      title: 'Eliminar este peso?',
      message: `O registo de ${item.waste?.name ?? 'resíduo'} deixa de contar para a campanha.`,
      confirmLabel: 'Eliminar',
      destructive: true,
      run: async () => {
        await deleteCollection.mutateAsync({ campaignId, collectionId: item.id });
        return { title: 'Peso eliminado' };
      },
    });
  }

  return (
    <View style={styles.list}>
      {pending.map((item) => (
        <PendingCollectionCard key={item.id} item={item} />
      ))}
      {pending.length > 0 && list.data?.items.length === 0 ? null : (
        <ListState list={list} emptyText="Ainda não há pesos registados." />
      )}
      {list.data?.items.map((c) => {
          const weight = c.actualWeightKg ?? c.estimatedWeightKg;
          return (
            <Card key={c.id} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>
                  {c.waste?.name ?? 'Resíduo'}{weight ? `, ${formatKg(weight)}${c.actualWeightKg ? '' : ' (estimado)'}` : ''}
                </Text>
                <Text style={styles.rowSub}>
                  {[c.beach?.name, c.unitQuantity > 1 ? `${c.unitQuantity} unidades` : null].filter(Boolean).join(', ')}
                </Text>
                <Text style={styles.rowMeta}>
                  {[c.recordedBy?.name, formatDateTime(c.createdAt)].filter(Boolean).join(', ')}
                </Text>
              </View>
              {canDelete ? (
                <IconButton icon="trash-2" label="Eliminar peso" onPress={() => remove(c)} />
              ) : null}
            </Card>
          );
        })}
      <LoadMore list={list} />
      <CampaignPhotos campaignId={campaignId} canManage={canDelete && started} />
    </View>
  );
}

// --- Comentários ---

function CommentsTab({ campaign, isManager }: { campaign: CampaignDetails; isManager: boolean }) {
  const tray = useTray();
  const { profile } = useAuth();
  const list = useComments(campaign.id);
  const post = usePostComment();
  const setVisibility = useSetCommentVisibility();
  const [text, setText] = useState('');

  async function send() {
    const body = text.trim();
    if (!body) return;
    try {
      await post.mutateAsync({ campaignId: campaign.id, body });
      setText('');
    } catch (e) {
      tray.error(e);
    }
  }

  async function toggleVisibility(c: Comment) {
    try {
      await setVisibility.mutateAsync({ campaignId: campaign.id, commentId: c.id, isVisible: !(c.isVisible ?? true) });
    } catch (e) {
      tray.error(e);
    }
  }

  return (
    <View style={styles.list}>
      {campaign.viewerCanPostComment ? (
        <Card>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Conta como correu"
            placeholderTextColor={colors.placeholder}
            multiline
            maxLength={8000}
            accessibilityLabel="Escrever comentário"
            style={styles.commentInput}
          />
          <Button title="Publicar" small onPress={() => void send()} loading={post.isPending} disabled={!text.trim()} style={{ alignSelf: 'flex-end' }} />
        </Card>
      ) : null}

      <ListState list={list} emptyText="Ainda não há comentários." />
      {list.data?.items.map((c) => {
          const hidden = c.isVisible === false;
          return (
            <Card key={c.id} style={[styles.comment, hidden && { opacity: 0.55 }]}>
              <View style={styles.commentHeader}>
                <Avatar name={c.user?.name ?? '?'} size={32} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>
                    {c.user?.name ?? 'Utilizador'}
                    {c.user?.id === profile?.id ? ' (tu)' : ''}
                  </Text>
                  <Text style={styles.rowMeta}>{formatDateTime(c.createdAt)}</Text>
                </View>
                {isManager ? (
                  <IconButton icon={hidden ? 'eye-off' : 'eye'} label={hidden ? 'Mostrar comentário' : 'Ocultar comentário'} onPress={() => void toggleVisibility(c)} />
                ) : null}
              </View>
              <Text style={styles.commentBody}>{c.body}</Text>
            </Card>
          );
        })}
      <LoadMore list={list} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm, marginTop: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowTitle: { ...type.bodyMedium },
  rowSub: { ...type.small, color: colors.textSoft },
  rowMeta: { ...type.small, color: colors.textSoft },
  error: { ...type.body, color: colors.danger, textAlign: 'center', marginTop: spacing.lg },
  empty: { ...type.body, color: colors.textSoft, textAlign: 'center', marginTop: spacing.lg },
  comment: { gap: spacing.sm },
  commentHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  commentBody: { ...type.body },
  commentInput: { minHeight: 70, fontSize: 16, color: colors.text, textAlignVertical: 'top', marginBottom: spacing.sm },
});
