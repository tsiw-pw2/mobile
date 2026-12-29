import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useCreateWasteCollection, useWasteItems } from '@/api/queries';
import type { CampaignDetails, WasteItem } from '@/api/types';
import { FormError } from '@/components/form';
import { Icon } from '@/components/Icon';
import { ManagedCampaign } from '@/components/ManagedCampaign';
import { goBack, Screen } from '@/components/Screen';
import { Text, TextInput } from '@/components/Text';
import { Badge, Button, Card, Chip, EmptyState, ErrorState, Field, FieldLabel, Loading } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useFinishCampaign } from '@/hooks/useFinishCampaign';
import { usePendingWeights } from '@/hooks/usePendingWeights';
import { useDone } from '@/hooks/useDone';
import { campaignHasStarted, errorMessage, formatKg } from '@/lib/domain';
import { parseWeight, weightProblem } from '@/lib/forms';
import { colors, palette, radius, spacing, type } from '@/lib/theme';
import { wasteKind, wasteOrder } from '@/lib/waste';

type Category = { name: string; items: WasteItem[] };

function groupByCategory(items: WasteItem[]): Category[] {
  const groups = new Map<string, WasteItem[]>();
  for (const item of items) {
    const name = item.categoryName || 'Outros';
    groups.set(name, [...(groups.get(name) ?? []), item]);
  }
  return [...groups].map(([name, list]) => ({ name, items: list })).sort((a, b) => wasteOrder(a.name) - wasteOrder(b.name));
}

export default function CollectScreen() {
  // Quem tem a inscrição confirmada também regista. É a mesma condição de ver as recolhas.
  return (
    <ManagedCampaign
      title="Registar resíduos"
      live
      allow={(campaign) => campaign.permissions.collections}
      denied={{ title: 'Ainda não podes registar', message: 'Só quem organiza ou tem a inscrição confirmada pode registar resíduos.' }}
    >
      {(campaign) => <Collect campaign={campaign} />}
    </ManagedCampaign>
  );
}

function Collect({ campaign }: { campaign: CampaignDetails }) {
  const { data, error, isPending, refetch } = useWasteItems();
  const pending = usePendingWeights(campaign.id);
  const finish = useFinishCampaign(campaign, pending.kg);
  const [weighing, setWeighing] = useState<string | null>(null);

  if (!data) return <Screen title="Registar resíduos">{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;
  if (campaign.editStatus === 'cancelada') {
    return (
      <Screen title="Registar resíduos">
        <EmptyState title="Limpeza cancelada" message="Numa limpeza cancelada não se registam resíduos." />
      </Screen>
    );
  }
  if (!campaignHasStarted(campaign)) {
    return (
      <Screen title="Registar resíduos">
        <EmptyState title="Ainda não começou" message="Só podes registar pesos depois da hora de início." />
      </Screen>
    );
  }

  const closed = campaign.editStatus === 'concluida';
  const { manage } = campaign.permissions;
  if (closed && !manage) {
    return (
      <Screen title="Registar resíduos">
        <EmptyState title="Limpeza terminada" message="Já não se registam pesos. Se faltar algum, fala com quem organiza." />
      </Screen>
    );
  }

  const categories = groupByCategory(data.items);
  const categoryOf = new Map(categories.flatMap((c) => c.items.map((item) => [item.id, c.name] as const)));
  const weights = new Map(campaign.metrics.wasteByType.map((row) => [row.typeName, row.weightKg]));
  for (const item of pending.waiting) {
    const name = categoryOf.get(item.wasteId) ?? 'Outros';
    weights.set(name, (weights.get(name) ?? 0) + item.actualWeightKg);
  }
  const total = Number(campaign.metrics.totalImpactWeightKg) + pending.kg;

  if (weighing) {
    return <Weigh campaign={campaign} categories={categories} weights={weights} total={total} selected={weighing} onSelect={setWeighing} onDone={() => setWeighing(null)} />;
  }

  return (
    <Screen
      title="Registar resíduos"
      subtitle="O que recolheram?"
      right={
        pending.items.length > 0 ? (
          <Badge icon="cloud-upload" tone="sun" label={pending.items.length === 1 ? '1 peso por enviar' : `${pending.items.length} pesos por enviar`} style={{ alignSelf: 'center' }} />
        ) : null
      }
      footer={
        <>
          <View style={styles.total}>
            <Text style={type.label}>Total</Text>
            <Text style={type.subheading}>{formatKg(total)}</Text>
          </View>
          {/* Dar a limpeza por terminada é só para quem a gere. */}
          {!manage ? <Button title="Voltar à limpeza" onPress={goBack} /> : closed && !finish.busy && !finish.done ? <Button title="Ver o resumo" onPress={() => router.replace(`/campaign/${campaign.id}/summary`)} /> : <Button title="Terminar" onPress={() => void finish.ask()} loading={finish.busy} done={finish.done} />}
        </>
      }
    >
      <View style={styles.grid}>
        {categories.map(({ name }) => {
          const kg = weights.get(name) ?? 0;
          const { icon, color } = wasteKind(name);
          return (
            <Card key={name} color={kg > 0 ? color : palette.neutral100} onPress={() => setWeighing(name)} label={`${name}, ${kg > 0 ? formatKg(kg) : 'por pesar'}`} style={styles.tile}>
              <Icon name={icon} />
              <View>
                <Text style={type.bodyMedium}>{name}</Text>
                <Text style={kg > 0 ? type.label : styles.soft}>{kg > 0 ? formatKg(kg) : 'Tocar para pesar'}</Text>
              </View>
            </Card>
          );
        })}
      </View>
      <Button title="Ver cada registo" variant="ghost" onPress={() => router.push({ pathname: '/campaign/[id]', params: { id: campaign.id, tab: 'collections' } })} />
    </Screen>
  );
}

type WeighProps = {
  campaign: CampaignDetails;
  categories: Category[];
  weights: Map<string, number>;
  total: number;
  selected: string;
  onSelect: (category: string) => void;
  onDone: () => void;
};

function Weigh({ campaign, categories, weights, total, selected, onSelect, onDone }: WeighProps) {
  const userId = useAuth().profile?.id ?? '';
  const create = useCreateWasteCollection();
  const { done, finish, reset } = useDone();
  const [text, setText] = useState('');
  const [quantity, setQuantity] = useState('');
  const [itemId, setItemId] = useState<string | null>(null);
  const [beachId, setBeachId] = useState(campaign.beaches[0]?.id);
  const [error, setError] = useState<string | null>(null);
  // Qual dos botões guardou: é nesse que aparece o progresso e a confirmação.
  const [ending, setEnding] = useState(false);
  const category = categories.find((c) => c.name === selected) ?? categories[0];
  const item = category.items.find((i) => i.id === itemId) ?? category.items[0];
  const others = total - (weights.get(category.name) ?? 0);

  // Devolve a confirmação a mostrar, ou null se não guardou.
  async function save(): Promise<string | null> {
    const problem = weightProblem(text) ?? (quantity && !/^0*[1-9]\d*$/.test(quantity) ? 'A quantidade tem de ser um número inteiro.' : null);
    setError(problem);
    if (problem || !beachId) return null;
    try {
      const result = await create.mutateAsync({
        userId,
        campaignId: campaign.id,
        campaignTitle: campaign.title,
        beachId,
        beachName: campaign.beaches.find((b) => b.id === beachId)?.name ?? '',
        wasteId: item.id,
        wasteName: item.name,
        unitQuantity: Number(quantity) || 1,
        actualWeightKg: parseWeight(text),
      });
      setText('');
      setQuantity('');
      return result === 'pending' ? 'Guardado no telemóvel' : 'Peso guardado';
    } catch (e) {
      setError(errorMessage(e));
      return null;
    }
  }

  async function saveAndNext() {
    setEnding(false);
    const saved = await save();
    if (!saved) return;
    // Sugere o tipo seguinte ainda por pesar.
    const next = categories.find((c) => c.name !== category.name && !weights.get(c.name));
    // Muda logo, para o que se escrever a seguir já contar para o tipo novo.
    if (next) onSelect(next.name);
    finish(saved, reset);
  }

  async function saveAndEnd() {
    if (!text) return onDone();
    setEnding(true);
    const saved = await save();
    if (saved) finish(saved, onDone);
  }

  return (
    <Screen
      title="Registar resíduos"
      subtitle="Quanto pesou?"
      leading="close"
      onLeading={onDone}
      form
      footer={
        <>
          <Button title="Terminar" variant="ghost" onPress={() => void saveAndEnd()} loading={ending && create.isPending} done={ending ? done : null} disabled={!ending && (create.isPending || !!done)} />
          <Button title="Guardar e pesar outro" onPress={() => void saveAndNext()} loading={!ending && create.isPending} done={ending ? null : done} disabled={ending && (create.isPending || !!done)} />
        </>
      }
    >
      <ChipRow>
        {categories.map(({ name }) => (
          <Chip key={name} label={name} selected={name === category.name} onPress={() => onSelect(name)} />
        ))}
      </ChipRow>
      <Card color={error ? palette.coral100 : wasteKind(category.name).color} style={styles.weight}>
        <View style={styles.weightRow}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="0"
            placeholderTextColor={palette.neutral700}
            keyboardType="decimal-pad"
            autoFocus
            maxLength={8}
            accessibilityLabel={`Peso de ${category.name.toLowerCase()}, em quilos`}
            style={[styles.weightInput, { width: Math.max(text.length, 1) * 30 + 12 }]}
          />
          <Text style={type.number}>kg</Text>
        </View>
        <Text style={type.body}>de {category.name.toLowerCase()}</Text>
      </Card>
      <FormError style={{ textAlign: 'center' }}>{error}</FormError>
      {others > 0 ? <Text style={[styles.soft, { textAlign: 'center', marginBottom: spacing.lg }]}>Já registaste {formatKg(others)} de outros tipos.</Text> : null}
      {category.items.length > 1 ? (
        <>
          <FieldLabel>O quê, ao certo</FieldLabel>
          <ChipRow>
            {category.items.map((i) => (
              <Chip key={i.id} label={i.name} selected={i.id === item.id} onPress={() => setItemId(i.id)} />
            ))}
          </ChipRow>
        </>
      ) : null}
      {campaign.beaches.length > 1 ? (
        <>
          <FieldLabel>Praia</FieldLabel>
          <ChipRow>
            {campaign.beaches.map((b) => (
              <Chip key={b.id} label={b.name} selected={b.id === beachId} onPress={() => setBeachId(b.id)} />
            ))}
          </ChipRow>
        </>
      ) : null}
      <Field label="Quantidade" optional value={quantity} onChangeText={setQuantity} keyboardType="number-pad" placeholder="Número de objetos ou sacos" />
    </Screen>
  );
}

function ChipRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.chipRow} contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm },
  tile: { flexGrow: 1, width: '48%', minHeight: 116, justifyContent: 'space-between', borderRadius: radius.lg },
  soft: { ...type.small, color: colors.textSoft },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.sm },
  chipRow: { flexGrow: 0, flexShrink: 0, marginHorizontal: -spacing.lg, marginBottom: spacing.lg },
  weight: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.card, minHeight: 160, marginBottom: spacing.md },
  weightRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  weightInput: { fontSize: 48, fontWeight: '500', letterSpacing: -0.96, color: colors.text, textAlign: 'right', padding: 0 },
});
