import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useCampaign, useCreateWasteCollection, useWasteItems } from '@/api/queries';
import type { WasteItem } from '@/api/types';
import { Button, Chip, EmptyState, ErrorState, Field, Loading } from '@/components/ui';
import { errorMessage } from '@/lib/domain';
import { colors, spacing } from '@/lib/theme';

export default function CollectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const campaignQuery = useCampaign(id);
  const wasteQuery = useWasteItems();
  const create = useCreateWasteCollection();
  const campaign = campaignQuery.data;
  const waste = wasteQuery.data;

  const [chosenBeachId, setBeachId] = useState<string | null>(null);
  // Com uma só praia não há nada para escolher.
  const beachId = chosenBeachId ?? (campaign?.beaches.length === 1 ? campaign.beaches[0].id : null);
  const [wasteId, setWasteId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [weight, setWeight] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Agrupar o catálogo de resíduos por categoria.
  const groups = useMemo(() => {
    const map = new Map<string, WasteItem[]>();
    for (const w of waste?.items ?? []) {
      const key = w.categoryName || 'Outros';
      map.set(key, [...(map.get(key) ?? []), w]);
    }
    return [...map.entries()];
  }, [waste]);

  async function submit() {
    const qty = Number(quantity);
    const kg = weight.trim() ? Number(weight.replace(',', '.')) : null;
    if (!beachId) return setError('Escolhe a praia.');
    if (!wasteId) return setError('Escolhe o tipo de resíduo.');
    if (!Number.isInteger(qty) || qty < 1) return setError('A quantidade deve ser um número inteiro positivo.');
    if (kg != null && (!Number.isFinite(kg) || kg < 0)) return setError('Peso inválido.');
    setError(null);
    try {
      await create.mutateAsync({ campaignId: id, body: { beachId, wasteId, unitQuantity: qty, actualWeightKg: kg } });
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  if (campaignQuery.isPending || wasteQuery.isPending) return <Loading />;
  if (!campaign || !waste) {
    return (
      <ErrorState
        error={campaignQuery.error ?? wasteQuery.error}
        onRetry={() => {
          void campaignQuery.refetch();
          void wasteQuery.refetch();
        }}
      />
    );
  }
  if (!campaign.permissions.manage) {
    return (
      <EmptyState
        icon="lock-closed-outline"
        title="Sem permissão"
        message="Só o organizador desta campanha ou um administrador pode registar recolhas."
      />
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Praia</Text>
        <View style={styles.chips}>
          {campaign.beaches.map((b) => (
            <Chip key={b.id} label={b.name} selected={beachId === b.id} onPress={() => setBeachId(b.id)} />
          ))}
        </View>

        <Text style={styles.label}>Resíduo</Text>
        {groups.map(([category, items]) => (
          <View key={category} style={{ marginBottom: spacing.md }}>
            <Text style={styles.category}>{category}</Text>
            <View style={styles.chips}>
              {items.map((w) => (
                <Chip key={w.id} label={w.name} selected={wasteId === w.id} onPress={() => setWasteId(w.id)} />
              ))}
            </View>
          </View>
        ))}

        <View style={styles.inline}>
          <View style={{ flex: 1 }}>
            <Field label="Quantidade (un.)" value={quantity} onChangeText={setQuantity} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Peso real (kg)"
              value={weight}
              onChangeText={setWeight}
              keyboardType="decimal-pad"
              placeholder="Opcional"
              hint="Sem peso, é calculada uma estimativa."
            />
          </View>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button title="Guardar recolha" icon="checkmark" onPress={submit} loading={create.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: 48 },
  label: { fontSize: 16, fontWeight: '600', color: colors.text, marginBottom: spacing.sm, marginTop: spacing.sm },
  category: { fontSize: 13, color: colors.muted, marginBottom: 6, textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  inline: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  error: { color: colors.danger, marginBottom: spacing.md, textAlign: 'center' },
});
