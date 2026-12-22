import { useController, useFormContext, type FieldValues } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { FormDateField, FormField } from '@/components/form';
import { Chip, FieldLabel } from '@/components/ui';
import { dateAt } from '@/lib/domain';
import type { CampaignEditValues } from '@/lib/forms';
import { spacing } from '@/lib/theme';

// Grupos de campos de uma campanha, partilhados entre criar (um grupo por passo) e editar (todos juntos).
// Precisam de um FormProvider à volta.

export function TimeAndPlaceFields() {
  const { control } = useFormContext<CampaignEditValues>();
  return (
    <>
      <View style={styles.inline}>
        <View style={{ flex: 1 }}>
          <FormDateField control={control} name="meetingTime" mode="time" label="Início" />
        </View>
        <View style={{ flex: 1 }}>
          <FormDateField control={control} name="endTime" mode="time" label="Fim" placeholder="Opcional" clearable initialDate={dateAt('12:00')} />
        </View>
      </View>
      <FormField control={control} name="meetingLocation" label="Ponto de encontro" placeholder="Junto à Anémona" hint="As inscrições fecham quando a limpeza começar." />
    </>
  );
}

const KIT = ['Luvas', 'Chapéu', 'Água', 'Botas', 'Pinça', 'Protetor solar'];

export function DetailFields() {
  const { control } = useFormContext<CampaignEditValues & FieldValues>();
  const { field } = useController({ control, name: 'whatToBring' });
  const selected: string[] = field.value;
  // Um artigo escrito na web também aparece, para não se perder ao guardar.
  const options = [...new Set([...KIT, ...selected])];
  return (
    <>
      <FormField control={control} name="title" label="Nome" placeholder="Limpeza em Matosinhos" />
      <FormField control={control} name="information" label="Descrição" optional placeholder="O que vão fazer nesse dia" multiline />
      <FieldLabel>O que levar</FieldLabel>
      <View style={styles.chips}>
        {options.map((item) => (
          <Chip
            key={item}
            label={item}
            selected={selected.includes(item)}
            onPress={() => field.onChange(selected.includes(item) ? selected.filter((i) => i !== item) : [...selected, item])}
          />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xl },
});
