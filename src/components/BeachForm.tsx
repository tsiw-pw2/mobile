import { zodResolver } from '@hookform/resolvers/zod';
import type { ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import type { Beach, BeachDraft } from '@/api/types';
import { FormError, FormField, FormScroll } from '@/components/form';
import { LocationPicker } from '@/components/LocationPicker';
import { Text } from '@/components/Text';
import { Button, Chip } from '@/components/ui';
import { DISTRICTS, districtCodeFromLabel } from '@/lib/domain';
import { beachForm, parseCoordinate, showServerError } from '@/lib/forms';
import { colors, spacing } from '@/lib/theme';

type Props = {
  beach?: Beach;
  submitLabel: string;
  onSubmit: (draft: BeachDraft) => Promise<void>;
  // Ações extra por baixo do botão (ex.: eliminar).
  children?: ReactNode;
};

export function BeachForm({ beach, submitLabel, onSubmit, children }: Props) {
  const { control, handleSubmit, setError, setValue, formState } = useForm({
    resolver: zodResolver(beachForm),
    defaultValues: {
      name: beach?.name ?? '',
      municipality: beach?.municipality ?? '',
      district: districtCodeFromLabel(beach?.district) ?? '',
      latitude: beach?.latitude ?? '',
      longitude: beach?.longitude ?? '',
    },
  });
  const [latitude, longitude] = useWatch({ control, name: ['latitude', 'longitude'] });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit({
        ...values,
        latitude: parseCoordinate(values.latitude),
        longitude: parseCoordinate(values.longitude),
      });
    } catch (e) {
      showServerError(e, values, setError);
    }
  });

  function pick(point: { latitude: number; longitude: number }) {
    const options = { shouldDirty: true, shouldValidate: true };
    setValue('latitude', point.latitude.toFixed(6), options);
    setValue('longitude', point.longitude.toFixed(6), options);
  }

  return (
    <FormScroll contentContainerStyle={styles.container}>
      <FormField control={control} name="name" label="Nome" placeholder="Praia de Matosinhos" />
      <FormField control={control} name="municipality" label="Concelho" placeholder="Matosinhos" />

      <Text style={styles.label}>Distrito</Text>
      <Controller
        control={control}
        name="district"
        render={({ field, fieldState }) => (
          <>
            <View style={styles.chips}>
              {DISTRICTS.map((d) => (
                <Chip key={d.code} label={d.label} selected={field.value === d.code} onPress={() => field.onChange(d.code)} />
              ))}
            </View>
            <FormError style={styles.error}>{fieldState.error?.message}</FormError>
          </>
        )}
      />

      <LocationPicker latitude={parseCoordinate(latitude)} longitude={parseCoordinate(longitude)} onPick={pick} />
      <View style={styles.inline}>
        <View style={{ flex: 1 }}>
          {/* O teclado decimal do iPhone não tem o sinal menos, preciso para a longitude em Portugal. */}
          <FormField control={control} name="latitude" label="Latitude" keyboardType="numbers-and-punctuation" placeholder="41.1779" />
        </View>
        <View style={{ flex: 1 }}>
          <FormField control={control} name="longitude" label="Longitude" keyboardType="numbers-and-punctuation" placeholder="-8.6917" />
        </View>
      </View>

      <FormError style={[styles.error, { textAlign: 'center' }]}>{formState.errors.root?.message}</FormError>
      <Button title={submitLabel} icon="checkmark" onPress={submit} loading={formState.isSubmitting} />
      {children}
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
