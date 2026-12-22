import { parseISO } from 'date-fns';
import { useFormContext, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { FormDateField, FormField } from '@/components/form';
import type { CampaignEditValues } from '@/lib/forms';
import { spacing } from '@/lib/theme';

// Campos comuns a criar e editar uma campanha. Precisa de um FormProvider à volta.
export function CampaignFields() {
  const { control } = useFormContext<CampaignEditValues>();
  const startDate = useWatch({ control, name: 'startDate' });
  return (
    <>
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
      <FormField control={control} name="vacancies" label="Vagas" keyboardType="number-pad" placeholder="Sem limite" />
      <FormField
        control={control}
        name="information"
        label="Informação / local de encontro"
        multiline
        placeholder="Ponto de encontro junto ao nadador-salvador…"
      />
    </>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', gap: spacing.md },
});
