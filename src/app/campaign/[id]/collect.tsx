import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useCampaign, useCreateWasteCollection, useWasteItems } from '@/api/queries';
import type { CampaignDetails, WasteItem } from '@/api/types';
import { FormError, FormField, FormScroll } from '@/components/form';
import { Button, Chip, EmptyState, ErrorState, Loading } from '@/components/ui';
import { useTray } from '@/components/Tray';
import { useAuth } from '@/context/AuthContext';
import { campaignHasStarted } from '@/lib/domain';
import { collectionForm, parseWeight, showServerError } from '@/lib/forms';
import { colors, spacing } from '@/lib/theme';

export default function CollectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const campaignQuery = useCampaign(id);
  const wasteQuery = useWasteItems();
  const campaign = campaignQuery.data;
  const waste = wasteQuery.data;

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
  if (!campaignHasStarted(campaign)) {
    return (
      <EmptyState
        icon="time-outline"
        title="Ainda não começou"
        message="Só podes registar recolhas depois da data e hora de início da campanha."
      />
    );
  }

  return <CollectForm campaign={campaign} wasteItems={waste.items} />;
}

function CollectForm({ campaign, wasteItems }: { campaign: CampaignDetails; wasteItems: WasteItem[] }) {
  const create = useCreateWasteCollection();
  const userId = useAuth().profile?.id ?? '';
  const tray = useTray();
  const { control, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(collectionForm),
    defaultValues: {
      // Com uma só praia não há nada para escolher.
      beachId: campaign.beaches.length === 1 ? campaign.beaches[0].id : '',
      wasteId: '',
      quantity: '1',
      weight: '',
    },
  });

  // Agrupar o catálogo de resíduos por categoria.
  const groups = useMemo(() => {
    const map = new Map<string, WasteItem[]>();
    for (const w of wasteItems) {
      const key = w.categoryName || 'Outros';
      map.set(key, [...(map.get(key) ?? []), w]);
    }
    return [...map.entries()];
  }, [wasteItems]);

  const submit = handleSubmit(async (values) => {
    try {
      const result = await create.mutateAsync({
        userId,
        campaignId: campaign.id,
        campaignTitle: campaign.title,
        beachId: values.beachId,
        beachName: campaign.beaches.find((b) => b.id === values.beachId)?.name ?? '',
        wasteId: values.wasteId,
        wasteName: wasteItems.find((w) => w.id === values.wasteId)?.name ?? '',
        unitQuantity: Number(values.quantity),
        actualWeightKg: parseWeight(values.weight),
      });
      router.back();
      if (result === 'pending') {
        // O iPhone não abre o painel enquanto este ecrã, que é um modal, está a sair.
        setTimeout(() => {
          void tray.success({ title: 'Guardada no telemóvel', message: 'É enviada sozinha quando houver ligação.' });
        }, 600);
      }
    } catch (e) {
      showServerError(e, values, setError);
    }
  });

  return (
    <FormScroll contentContainerStyle={styles.container}>
      <Text style={styles.label}>Praia</Text>
      <Controller
        control={control}
        name="beachId"
        render={({ field, fieldState }) => (
          <>
            <View style={styles.chips}>
              {campaign.beaches.map((b) => (
                <Chip key={b.id} label={b.name} selected={field.value === b.id} onPress={() => field.onChange(b.id)} />
              ))}
            </View>
            <FormError style={styles.error}>{fieldState.error?.message}</FormError>
          </>
        )}
      />

      <Text style={styles.label}>Resíduo</Text>
      <Controller
        control={control}
        name="wasteId"
        render={({ field, fieldState }) => (
          <>
            {groups.map(([category, items]) => (
              <View key={category} style={{ marginBottom: spacing.md }}>
                <Text style={styles.category}>{category}</Text>
                <View style={styles.chips}>
                  {items.map((w) => (
                    <Chip key={w.id} label={w.name} selected={field.value === w.id} onPress={() => field.onChange(w.id)} />
                  ))}
                </View>
              </View>
            ))}
            <FormError style={styles.error}>{fieldState.error?.message}</FormError>
          </>
        )}
      />

      <View style={styles.inline}>
        <View style={{ flex: 1 }}>
          <FormField control={control} name="quantity" label="Quantidade (un.)" keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <FormField
            control={control}
            name="weight"
            label="Peso real (kg)"
            keyboardType="decimal-pad"
            placeholder="Ex.: 2,5"
          />
        </View>
      </View>

      <FormError style={[styles.error, { textAlign: 'center' }]}>{formState.errors.root?.message}</FormError>
      <Button title="Guardar recolha" icon="checkmark" onPress={submit} loading={formState.isSubmitting} />
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: 48 },
  label: { fontSize: 16, fontWeight: '600', color: colors.text, marginBottom: spacing.sm, marginTop: spacing.sm },
  category: { fontSize: 13, color: colors.muted, marginBottom: 6, textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  inline: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  error: { color: colors.danger, marginBottom: spacing.md },
});
