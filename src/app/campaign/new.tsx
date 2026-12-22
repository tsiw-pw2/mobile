import { zodResolver } from '@hookform/resolvers/zod';
import { parseISO } from 'date-fns';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAllBeaches, useCreateCampaign } from '@/api/queries';
import { FormDateField, FormError, FormField, FormScroll } from '@/components/form';
import { Button, Chip } from '@/components/ui';
import { CAMPAIGN_STATUSES, DISTRICTS, districtCodeFromLabel, errorMessage } from '@/lib/domain';
import { campaignForm, showServerError } from '@/lib/forms';
import { colors, spacing } from '@/lib/theme';

export default function NewCampaignScreen() {
  const beachesQuery = useAllBeaches();
  const allBeaches = beachesQuery.data?.items;
  const create = useCreateCampaign();
  const { control, handleSubmit, setError, setValue, formState } = useForm({
    resolver: zodResolver(campaignForm),
    defaultValues: {
      title: '',
      startDate: '',
      endDate: '',
      meetingTime: '09:00',
      information: '',
      status: 'aberta_inscricoes' as const,
      district: '',
      beachIds: [],
    },
  });
  const [district, startDate] = useWatch({ control, name: ['district', 'startDate'] });

  // A API exige que todas as praias pertençam ao distrito da campanha.
  const districtsWithBeaches = useMemo(() => {
    const codes = new Set(allBeaches?.map((b) => districtCodeFromLabel(b.district)));
    return DISTRICTS.filter((d) => codes.has(d.code));
  }, [allBeaches]);

  const beachesInDistrict = useMemo(
    () => (allBeaches ?? []).filter((b) => districtCodeFromLabel(b.district) === district),
    [allBeaches, district],
  );

  const submit = handleSubmit(async (values) => {
    try {
      const created = await create.mutateAsync({ ...values, endDate: values.endDate || values.startDate });
      router.replace(`/campaign/${created.id}`);
    } catch (e) {
      showServerError(e, values, setError);
    }
  });

  return (
    <FormScroll contentContainerStyle={styles.container}>
      <FormField control={control} name="title" label="Título" placeholder="Limpeza de Verão — Matosinhos" />
      <View style={styles.inline}>
        <View style={{ flex: 1 }}>
          <FormDateField control={control} name="startDate" label="Início" placeholder="Escolher data" />
        </View>
        <View style={{ flex: 1 }}>
          <FormDateField
            control={control}
            name="endDate"
            label="Fim"
            placeholder="Opcional"
            clearable
            minimumDate={startDate ? parseISO(startDate) : undefined}
          />
        </View>
      </View>
      <FormDateField control={control} name="meetingTime" mode="time" label="Hora de encontro" />
      <FormField
        control={control}
        name="information"
        label="Informação / local de encontro"
        multiline
        placeholder="Ponto de encontro junto ao nadador-salvador…"
      />

      <Text style={styles.label}>Estado inicial</Text>
      <Controller
        control={control}
        name="status"
        render={({ field }) => (
          <View style={styles.chips}>
            {CAMPAIGN_STATUSES.filter((s) => s.key !== 'concluida' && s.key !== 'cancelada').map((s) => (
              <Chip key={s.key} label={s.label} selected={field.value === s.key} onPress={() => field.onChange(s.key)} />
            ))}
          </View>
        )}
      />

      <Text style={styles.label}>Distrito</Text>
      {beachesQuery.isPending ? <ActivityIndicator style={{ marginBottom: spacing.lg }} /> : null}
      {beachesQuery.isError && !allBeaches ? (
        <>
          <Text style={styles.error}>{errorMessage(beachesQuery.error)}</Text>
          <Button title="Tentar novamente" small variant="secondary" onPress={() => void beachesQuery.refetch()} style={{ marginBottom: spacing.lg }} />
        </>
      ) : null}
      <Controller
        control={control}
        name="district"
        render={({ field, fieldState }) => (
          <>
            <View style={styles.chips}>
              {districtsWithBeaches.map((d) => (
                <Chip
                  key={d.code}
                  label={d.label}
                  selected={field.value === d.code}
                  onPress={() => {
                    field.onChange(d.code);
                    setValue('beachIds', []);
                  }}
                />
              ))}
            </View>
            <FormError style={styles.error}>{fieldState.error?.message}</FormError>
          </>
        )}
      />

      <Controller
        control={control}
        name="beachIds"
        render={({ field, fieldState }) => (
          <>
            {district ? (
              <>
                <Text style={styles.label}>Praias</Text>
                <View style={styles.chips}>
                  {beachesInDistrict.map((b) => (
                    <Chip
                      key={b.id}
                      label={`${b.name} (${b.municipality})`}
                      selected={field.value.includes(b.id)}
                      onPress={() =>
                        field.onChange(
                          field.value.includes(b.id) ? field.value.filter((id) => id !== b.id) : [...field.value, b.id],
                        )
                      }
                    />
                  ))}
                </View>
              </>
            ) : null}
            <FormError style={styles.error}>{fieldState.error?.message}</FormError>
          </>
        )}
      />

      <FormError style={[styles.error, { textAlign: 'center' }]}>{formState.errors.root?.message}</FormError>
      <Button title="Criar campanha" icon="add" onPress={submit} loading={formState.isSubmitting} style={{ marginTop: spacing.lg }} />
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: 48 },
  inline: { flexDirection: 'row', gap: spacing.md },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  error: { color: colors.danger, fontSize: 13, marginBottom: spacing.md },
});
