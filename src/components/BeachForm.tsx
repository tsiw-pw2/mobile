import { zodResolver } from '@hookform/resolvers/zod';
import type { ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import type { Beach, BeachDraft } from '@/api/types';
import { FormError, FormField, FormSelectField } from '@/components/form';
import { LocationPicker } from '@/components/LocationPicker';
import { goBack, Screen } from '@/components/Screen';
import { Button } from '@/components/ui';
import { useDone } from '@/hooks/useDone';
import { DISTRICTS, districtCodeFromLabel } from '@/lib/domain';
import { beachForm, parseCoordinate, showServerError } from '@/lib/forms';
import { municipalitiesOf } from '@/lib/municipalities';
import { spacing } from '@/lib/theme';

const DISTRICT_OPTIONS = DISTRICTS.map((d) => ({ key: d.code, label: d.label }));

type Props = {
  title: string;
  beach?: Beach;
  submitLabel: string;
  // O que o botão mostra depois de guardar, antes de a página fechar.
  doneLabel: string;
  onSubmit: (draft: BeachDraft) => Promise<void>;
  // Ações extra por baixo do formulário (ex.: eliminar). `busy`: está a guardar ou acabou de guardar.
  children?: (busy: boolean) => ReactNode;
};

export function BeachForm({ title, beach, submitLabel, doneLabel, onSubmit, children }: Props) {
  const { done, finish } = useDone();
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
  const [latitude, longitude, district, municipality] = useWatch({ control, name: ['latitude', 'longitude', 'district', 'municipality'] });
  // Uma praia antiga pode ter um concelho escrito de outra forma: mantém-se na lista para não se perder.
  const known = municipalitiesOf(district);
  const municipalities = municipality && !known.includes(municipality) ? [municipality, ...known] : known;

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit({
        ...values,
        latitude: parseCoordinate(values.latitude),
        longitude: parseCoordinate(values.longitude),
      });
      finish(doneLabel, goBack);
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
    <Screen title={title} form footer={<Button title={submitLabel} onPress={() => void submit()} loading={formState.isSubmitting} done={done} />}>
      <FormField control={control} name="name" label="Nome" placeholder="Praia de Matosinhos" />
      <FormSelectField
        control={control}
        name="district"
        label="Distrito"
        placeholder="Escolher distrito"
        options={DISTRICT_OPTIONS}
        onSelect={(next) => {
          // O concelho é do distrito anterior.
          if (next !== district) setValue('municipality', '', { shouldDirty: true });
        }}
      />
      <FormSelectField
        control={control}
        name="municipality"
        label="Concelho"
        placeholder={district ? 'Escolher concelho' : 'Escolhe primeiro o distrito'}
        options={municipalities.map((m) => ({ key: m, label: m }))}
        disabled={!district}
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
      {children?.(formState.isSubmitting || !!done)}
    </Screen>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', gap: spacing.md },
});
