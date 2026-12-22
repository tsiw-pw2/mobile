import { zodResolver } from '@hookform/resolvers/zod';
import type { ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import type { Beach, BeachDraft } from '@/api/types';
import { FormError, FormField } from '@/components/form';
import { LocationPicker } from '@/components/LocationPicker';
import { Screen } from '@/components/Screen';
import { Button, Chip, FieldLabel } from '@/components/ui';
import { DISTRICTS, districtCodeFromLabel } from '@/lib/domain';
import { beachForm, parseCoordinate, showServerError } from '@/lib/forms';
import { spacing } from '@/lib/theme';

type Props = {
  title: string;
  beach?: Beach;
  submitLabel: string;
  onSubmit: (draft: BeachDraft) => Promise<void>;
  // Ações extra por baixo do botão (ex.: eliminar).
  children?: ReactNode;
};

export function BeachForm({ title, beach, submitLabel, onSubmit, children }: Props) {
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
    <Screen title={title} form footer={<Button title={submitLabel} onPress={() => void submit()} loading={formState.isSubmitting} />}>
      <FormField control={control} name="name" label="Nome" placeholder="Praia de Matosinhos" />
      <FormField control={control} name="municipality" label="Concelho" placeholder="Matosinhos" />

      <FieldLabel>Distrito</FieldLabel>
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
            <FormError>{fieldState.error?.message}</FormError>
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

      <FormError>{formState.errors.root?.message}</FormError>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
});
