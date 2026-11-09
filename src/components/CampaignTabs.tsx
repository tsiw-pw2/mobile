import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/components/Text';
import * as api from '@/api/services';
import type { CampaignDetails, Comment, Registration, WasteCollection } from '@/api/types';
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
  isManager: boolean;
  reloadKey: number;
  onChanged: () => void;
};

export function CampaignTabs({ campaign, isManager, reloadKey, onChanged }: Props) {
  const [tab, setTab] = useState<TabKey>('beaches');
  // Abas já abertas ficam montadas (escondidas) para não recarregar nem encolher a página.
  const [visited, setVisited] = useState<Set<TabKey>>(() => new Set(['beaches']));
  // Altura reservada ao trocar de aba: evita que o ScrollView encolha e salte para o topo.
  const [minHeight, setMinHeight] = useState(0);
  const panelHeight = useRef(0);

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'beaches', label: `Praias (${campaign.beaches.length})` },
    { key: 'collections', label: 'Recolhas' },
    { key: 'comments', label: 'Comentários' },
    ...(isManager ? [{ key: 'registrations' as const, label: 'Inscrições' }] : []),
  ];

  function select(key: TabKey) {
    if (key === tab) return;
    setMinHeight(panelHeight.current);
    setVisited((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
    setTab(key);
  }

  function panel(key: TabKey, content: ReactNode) {
    if (!visited.has(key)) return null;
    const active = tab === key;
    return (
      <View
        key={key}
        style={active ? undefined : styles.hiddenPanel}
        onLayout={active ? (e) => (panelHeight.current = e.nativeEvent.layout.height) : undefined}
      >
        {content}
      </View>
    );
  }

  return (
    <View style={{ marginTop: spacing.xl }}>
      <View style={styles.segmented}>
        {tabs.map((t) => (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t.key }}
            onPress={() => select(t.key)}
            style={[styles.segment, tab === t.key && styles.segmentActive]}
          >
            <Text numberOfLines={1} style={[styles.segmentText, tab === t.key && styles.segmentTextActive]}>
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={{ minHeight }}>
        {panel('beaches', <BeachesTab campaign={campaign} />)}
        {panel(
          'collections',
          <CollectionsTab campaignId={campaign.id} canDelete={isManager} reloadKey={reloadKey} onChanged={onChanged} />,
        )}
        {panel('comments', <CommentsTab campaign={campaign} isManager={isManager} reloadKey={reloadKey} />)}
        {isManager ? panel('registrations', <RegistrationsTab campaignId={campaign.id} reloadKey={reloadKey} onChanged={onChanged} />) : null}
      </View>
    </View>
  );
}

// --- Carregamento genérico de listas ---

function useList<T>(loader: () => Promise<{ items: T[] }>, deps: unknown[]) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems((await loader()).items);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
    // O loader é recriado a cada render; recarregamos apenas quando `deps` mudam.
  }, deps);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { items, loading, error, reload };
}

function ListState({ loading, error, empty, emptyText }: { loading: boolean; error: string | null; empty: boolean; emptyText: string }) {
  if (loading) return <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.primary} />;
  if (error) return <Text style={styles.error}>{error}</Text>;
  if (empty) return <Text style={styles.empty}>{emptyText}</Text>;
  return null;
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

function CollectionsTab({
  campaignId,
  canDelete,
  reloadKey,
  onChanged,
}: {
  campaignId: string;
  canDelete: boolean;
  reloadKey: number;
  onChanged: () => void;
}) {
  const { items, loading, error } = useList<WasteCollection>(() => api.listWasteCollections(campaignId), [campaignId, reloadKey]);

  function remove(item: WasteCollection) {
    Alert.alert('Eliminar recolha', `Eliminar o registo de ${item.waste?.name ?? 'resíduo'}?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteWasteCollection(campaignId, item.id);
            onChanged();
          } catch (e) {
            Alert.alert('Erro', errorMessage(e));
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.list}>
      <ListState loading={loading} error={error} empty={items.length === 0} emptyText="Ainda não há recolhas registadas." />
      {!loading &&
        items.map((c) => {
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
                <Pressable onPress={() => remove(c)} hitSlop={10}>
                  <Ionicons name="trash-outline" size={20} color={colors.danger} />
                </Pressable>
              ) : null}
            </Card>
          );
        })}
    </View>
  );
}

// --- Comentários ---

function CommentsTab({ campaign, isManager, reloadKey }: { campaign: CampaignDetails; isManager: boolean; reloadKey: number }) {
  const { profile } = useAuth();
  const [refresh, setRefresh] = useState(0);
  const { items, loading, error } = useList<Comment>(() => api.listComments(campaign.id), [campaign.id, reloadKey, refresh]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  async function send() {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    try {
      await api.postComment(campaign.id, body);
      setText('');
      setRefresh((r) => r + 1);
    } catch (e) {
      Alert.alert('Erro', errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  async function toggleVisibility(c: Comment) {
    try {
      await api.setCommentVisibility(campaign.id, c.id, !(c.isVisible ?? true));
      setRefresh((r) => r + 1);
    } catch (e) {
      Alert.alert('Erro', errorMessage(e));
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
          <Button title="Publicar" small icon="send" onPress={send} loading={sending} disabled={!text.trim()} style={{ alignSelf: 'flex-end' }} />
        </Card>
      ) : campaign.editStatus !== 'concluida' ? (
        <Text style={styles.hint}>Os comentários ficam disponíveis quando a campanha estiver concluída.</Text>
      ) : null}

      <ListState loading={loading} error={error} empty={items.length === 0} emptyText="Ainda não há comentários." />
      {!loading &&
        items.map((c) => {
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
                  <Pressable onPress={() => toggleVisibility(c)} hitSlop={10}>
                    <Ionicons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
                  </Pressable>
                ) : null}
              </View>
              <Text style={styles.commentBody}>{c.body}</Text>
            </Card>
          );
        })}
    </View>
  );
}

// --- Inscrições (organizador / admin) ---

function RegistrationsTab({ campaignId, reloadKey, onChanged }: { campaignId: string; reloadKey: number; onChanged: () => void }) {
  const { items, loading, error } = useList<Registration>(() => api.listRegistrations(campaignId), [campaignId, reloadKey]);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function patch(r: Registration, body: { status?: number; attendance?: boolean | null }) {
    setBusyId(r.id);
    try {
      await api.patchRegistration(campaignId, r.id, body);
      onChanged();
    } catch (e) {
      Alert.alert('Erro', errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <View style={styles.list}>
      <ListState loading={loading} error={error} empty={items.length === 0} emptyText="Ainda não há inscrições." />
      {!loading &&
        items.map((r) => (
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
    </View>
  );
}

const styles = StyleSheet.create({
  hiddenPanel: { display: 'none' },
  segmented: {
    flexDirection: 'row',
    gap: 4,
    borderBottomWidth: 1,
    borderBottomColor: palette.neutral200,
    marginBottom: spacing.lg,
  },
  segment: { flex: 1, paddingVertical: 10, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -1 },
  segmentActive: { borderBottomColor: palette.blue500 },
  segmentText: { fontSize: 14, lineHeight: 20, fontWeight: '500', color: palette.neutral500 },
  segmentTextActive: { color: palette.neutral950 },
  list: { gap: spacing.sm, marginTop: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  rowTitle: { fontWeight: '600', color: colors.text, fontSize: 15 },
  rowSub: { color: colors.textSoft, fontSize: 13, marginTop: 2 },
  rowMeta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  error: { color: colors.danger, textAlign: 'center', marginTop: spacing.lg },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.lg },
  hint: { color: colors.textSoft, fontSize: 14, fontStyle: 'italic' },
  comment: { padding: spacing.md },
  commentHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  commentBody: { color: colors.text, fontSize: 15, lineHeight: 21, marginTop: spacing.sm },
  commentInput: { minHeight: 70, fontSize: 15, color: colors.text, textAlignVertical: 'top', marginBottom: spacing.sm },
  regActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
});
