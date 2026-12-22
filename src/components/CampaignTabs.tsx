import { Ionicons } from '@expo/vector-icons';
import type { UseInfiniteQueryResult } from '@tanstack/react-query';
import { useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/components/Text';
import {
  useComments,
  useDeleteWasteCollection,
  usePatchRegistration,
  usePendingCollections,
  usePostComment,
  useRegistrations,
  useSetCommentVisibility,
  useWasteCollections,
} from '@/api/queries';
import type { CampaignDetails, Comment, Registration, WasteCollection } from '@/api/types';
import { PendingCollectionCard } from '@/components/PendingCollectionCard';
import { SegmentedTabs, TabPanel } from '@/components/SegmentedTabs';
import { useTray } from '@/components/Tray';
import { Avatar, Badge, Button, Card } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import {
  errorMessage,
  formatDateTime,
  formatKg,
  registrationStatusTone,
  registrationStatusLabel,
} from '@/lib/domain';
import { colors, palette, spacing } from '@/lib/theme';

type TabKey = 'beaches' | 'collections' | 'comments' | 'registrations';

type Props = {
  campaign: CampaignDetails;
};

export function CampaignTabs({ campaign }: Props) {
  const { permissions } = campaign;
  const [selectedTab, setTab] = useState<TabKey>('beaches');
  // Abas já abertas ficam montadas (escondidas) para não recarregar nem encolher a página.
  const [visited, setVisited] = useState<Set<TabKey>>(() => new Set(['beaches']));
  // Altura reservada ao trocar de aba: evita que o ScrollView encolha e salte para o topo.
  const [minHeight, setMinHeight] = useState(0);
  const panelHeight = useRef(0);
  // Lado de onde entra o painel: direita ao avançar, esquerda ao recuar.
  const [from, setFrom] = useState<1 | -1>(1);

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'beaches', label: `Praias (${campaign.beaches.length})` },
    ...(permissions.collections ? [{ key: 'collections' as const, label: 'Recolhas' }] : []),
    ...(permissions.comments ? [{ key: 'comments' as const, label: 'Comentários' }] : []),
    ...(permissions.registrations ? [{ key: 'registrations' as const, label: 'Inscrições' }] : []),
  ];
  // Se a aba aberta deixar de ser permitida (ex.: inscrição cancelada), voltar às praias.
  const tab = tabs.some((t) => t.key === selectedTab) ? selectedTab : 'beaches';

  function select(key: TabKey) {
    if (key === tab) return;
    setMinHeight(panelHeight.current);
    setFrom(tabs.findIndex((t) => t.key === key) > tabs.findIndex((t) => t.key === tab) ? 1 : -1);
    setVisited((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
    setTab(key);
  }

  function panel(key: TabKey, content: ReactNode) {
    if (!visited.has(key) || !tabs.some((t) => t.key === key)) return null;
    return (
      <TabPanel key={key} active={tab === key} from={from} onLayout={(e) => (panelHeight.current = e.nativeEvent.layout.height)}>
        {content}
      </TabPanel>
    );
  }

  return (
    <View style={{ marginTop: spacing.xl }}>
      <SegmentedTabs tabs={tabs} selected={tab} onSelect={select} style={{ marginBottom: spacing.lg }} />

      <View style={{ minHeight }}>
        {panel('beaches', <BeachesTab campaign={campaign} />)}
        {panel(
          'collections',
          <CollectionsTab campaignId={campaign.id} canDelete={permissions.manage} />,
        )}
        {panel('comments', <CommentsTab campaign={campaign} isManager={permissions.manage} />)}
        {panel('registrations', <RegistrationsTab campaignId={campaign.id} />)}
      </View>
    </View>
  );
}

// --- Estados comuns às listas dos separadores ---

type ListQuery<T> = UseInfiniteQueryResult<{ items: T[]; total: number }, Error>;

function ListState<T>({ list, emptyText }: { list: ListQuery<T>; emptyText: string }) {
  if (list.isPending) return <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.primary} />;
  if (!list.data) {
    return (
      <>
        <Text style={styles.error}>{errorMessage(list.error)}</Text>
        <Button title="Tentar novamente" small variant="secondary" onPress={() => void list.refetch()} style={{ alignSelf: 'center' }} />
      </>
    );
  }
  if (list.data.items.length === 0) return <Text style={styles.empty}>{emptyText}</Text>;
  return null;
}

// Estes separadores vivem dentro do scroll da campanha, por isso a página seguinte pede-se com um botão.
function LoadMore<T>({ list }: { list: ListQuery<T> }) {
  if (!list.hasNextPage) return null;
  return (
    <Button
      title="Carregar mais"
      small
      variant="secondary"
      loading={list.isFetchingNextPage}
      onPress={() => void list.fetchNextPage()}
      style={{ alignSelf: 'center' }}
    />
  );
}

// --- Praias ---

function BeachesTab({ campaign }: { campaign: CampaignDetails }) {
  if (campaign.beaches.length === 0) return <Text style={styles.empty}>Sem praias associadas.</Text>;
  return (
    <View style={styles.list}>
      {campaign.beaches.map((b) => (
        <Card key={b.id} style={styles.row}>
          <Ionicons name="umbrella-outline" size={22} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{b.name}</Text>
            <Text style={styles.rowSub}>{[b.parish, b.municipality, b.district].filter(Boolean).join(', ')}</Text>
          </View>
        </Card>
      ))}
    </View>
  );
}

// --- Recolhas ---

function CollectionsTab({ campaignId, canDelete }: { campaignId: string; canDelete: boolean }) {
  const tray = useTray();
  const list = useWasteCollections(campaignId);
  const userId = useAuth().profile?.id ?? '';
  const pending = usePendingCollections(userId).data?.filter((item) => item.campaignId === campaignId) ?? [];
  const deleteCollection = useDeleteWasteCollection();

  function remove(item: WasteCollection) {
    void tray.ask({
      title: 'Eliminar recolha?',
      message: `O registo de ${item.waste?.name ?? 'resíduo'} deixa de contar para a campanha.`,
      icon: 'trash-outline',
      confirmLabel: 'Eliminar',
      destructive: true,
      run: async () => {
        await deleteCollection.mutateAsync({ campaignId, collectionId: item.id });
        return { title: 'Recolha eliminada' };
      },
    });
  }

  return (
    <View style={styles.list}>
      {pending.map((item) => (
        <PendingCollectionCard key={item.id} item={item} />
      ))}
      {pending.length > 0 && list.data?.items.length === 0 ? null : (
        <ListState list={list} emptyText="Ainda não há recolhas registadas." />
      )}
      {list.data?.items.map((c) => {
          const weight = c.actualWeightKg ?? c.estimatedWeightKg;
          return (
            <Card key={c.id} style={styles.row}>
              <Ionicons name="trash-bin-outline" size={22} color={palette.neutral700} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>
                  {c.unitQuantity} × {c.waste?.name ?? 'Resíduo'}
                </Text>
                <Text style={styles.rowSub}>
                  {c.beach?.name ?? '—'}
                  {weight ? ` · ${formatKg(weight)}${c.actualWeightKg ? '' : ' (estimado)'}` : ''}
                </Text>
                <Text style={styles.rowMeta}>
                  {c.recordedBy?.name ?? '—'} · {formatDateTime(c.createdAt)}
                </Text>
              </View>
              {canDelete ? (
                <Pressable onPress={() => remove(c)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Eliminar recolha">
                  <Ionicons name="trash-outline" size={20} color={colors.danger} />
                </Pressable>
              ) : null}
            </Card>
          );
        })}
      <LoadMore list={list} />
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
            placeholder="Partilha como correu a limpeza…"
            placeholderTextColor={colors.muted}
            multiline
            maxLength={8000}
            style={styles.commentInput}
          />
          <Button title="Publicar" small icon="send" onPress={send} loading={post.isPending} disabled={!text.trim()} style={{ alignSelf: 'flex-end' }} />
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
                  <Pressable
                    onPress={() => toggleVisibility(c)}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel={hidden ? 'Mostrar comentário' : 'Ocultar comentário'}
                  >
                    <Ionicons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
                  </Pressable>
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

// --- Inscrições (organizador / admin) ---

function RegistrationsTab({ campaignId }: { campaignId: string }) {
  const tray = useTray();
  const list = useRegistrations(campaignId);
  const patchRegistration = usePatchRegistration();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function patch(r: Registration, body: { status?: number; attendance?: boolean | null }) {
    setBusyId(r.id);
    try {
      await patchRegistration.mutateAsync({ campaignId, registrationId: r.id, body });
    } catch (e) {
      tray.error(e);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <View style={styles.list}>
      <ListState list={list} emptyText="Ainda não há inscrições." />
      {list.data?.items.map((r) => (
          <Card key={r.id}>
            <View style={styles.commentHeader}>
              <Avatar name={r.user?.name ?? '?'} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{r.user?.name ?? 'Voluntário'}</Text>
                <Text style={styles.rowMeta}>{r.user?.email}</Text>
              </View>
              <Badge label={registrationStatusLabel(r.status)} tone={registrationStatusTone(r.status)} />
            </View>
            <View style={styles.regActions}>
              {busyId === r.id ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <>
                  {r.status !== 1 ? <Button title="Confirmar" small icon="checkmark" onPress={() => patch(r, { status: 1 })} /> : null}
                  {r.status !== 2 ? <Button title="Recusar" small variant="danger" onPress={() => patch(r, { status: 2 })} /> : null}
                  {r.status === 1 ? (
                    <Button
                      title={r.attendance ? 'Presente' : 'Marcar presença'}
                      small
                      variant={r.attendance ? 'primary' : 'secondary'}
                      icon={r.attendance ? 'checkmark-done' : 'person-outline'}
                      onPress={() => patch(r, { attendance: !r.attendance })}
                    />
                  ) : null}
                </>
              )}
            </View>
          </Card>
        ))}
      <LoadMore list={list} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm, marginTop: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  rowTitle: { fontWeight: '600', color: colors.text, fontSize: 15 },
  rowSub: { color: colors.textSoft, fontSize: 13, marginTop: 2 },
  rowMeta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  error: { color: colors.danger, textAlign: 'center', marginTop: spacing.lg },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.lg },
  comment: { padding: spacing.md },
  commentHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  commentBody: { color: colors.text, fontSize: 15, lineHeight: 21, marginTop: spacing.sm },
  commentInput: { minHeight: 70, fontSize: 15, color: colors.text, textAlignVertical: 'top', marginBottom: spacing.sm },
  regActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
});
