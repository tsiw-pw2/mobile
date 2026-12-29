import { zodResolver } from '@hookform/resolvers/zod';
import { parseISO } from 'date-fns';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FormProvider, useController, useForm, useFormContext, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { useAllBeaches, useCreateCampaign } from '@/api/queries';
import type { Beach } from '@/api/types';
import { DetailFields, TimeAndPlaceFields } from '@/components/CampaignFields';
import { FormDateField, FormError } from '@/components/form';
import { MonthCalendar } from '@/components/MonthCalendar';
import { MiniAwning } from '@/components/Awning';
import { goBack, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Button, Card, Chip, EmptyState, ErrorState, Field, FieldLabel, IconButton, Loading } from '@/components/ui';
import { useDone } from '@/hooks/useDone';
import { CAMPAIGN_STATUSES, districtCodeFromLabel, longDay, placeLabel, shortBeach } from '@/lib/domain';
import { campaignDraft, campaignForm, showServerError, type CampaignValues } from '@/lib/forms';
import { colors, palette, radius, spacing, type } from '@/lib/theme';

type Step = 'beach' | 'day' | 'time' | 'people' | 'details';

// Campos que cada passo confirma antes de avançar.
const FIELDS: Record<Step, (keyof CampaignValues)[]> = {
  beach: ['beachIds'],
  day: ['startDate'],
  time: ['meetingTime', 'endTime', 'meetingLocation'],
  people: ['vacancies'],
  details: [],
};

const STEPS: Step[] = ['day', 'time', 'people', 'details'];

export default function NewCampaignScreen() {
  const { beach } = useLocalSearchParams<{ beach?: string }>();
  const { data: beaches, error, isPending, refetch } = useAllBeaches();
  if (!beaches) return <Screen title="Nova limpeza">{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;
  return <Wizard beaches={beaches} initial={beaches.find((b) => b.id === beach)} />;
}

function Wizard({ beaches, initial }: { beaches: Beach[]; initial?: Beach }) {
  const create = useCreateCampaign();
  const { done, finish } = useDone();
  const steps: Step[] = initial ? STEPS : ['beach', ...STEPS];
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const form = useForm({
    resolver: zodResolver(campaignForm),
    defaultValues: {
      title: initial ? `Limpeza em ${shortBeach(initial.name)}` : '',
      startDate: '',
      endDate: '',
      meetingTime: '10:00',
      endTime: '13:00',
      meetingLocation: '',
      information: '',
      whatToBring: ['Luvas', 'Chapéu', 'Água'],
      vacancies: '40',
      status: 'aberta_inscricoes' as const,
      beachIds: initial ? [initial.id] : [],
    } satisfies CampaignValues as CampaignValues,
  });
  const { control, handleSubmit, setError, setValue, getValues, trigger, formState } = form;
  const [startDate, beachIds] = useWatch({ control, name: ['startDate', 'beachIds'] });
  const chosen = beaches.filter((b) => beachIds.includes(b.id));

  const publish = handleSubmit(
    async (values) => {
      try {
        const district = districtCodeFromLabel(chosen[0]?.district) ?? '';
        const { id } = await create.mutateAsync({ ...campaignDraft(values), district });
        const open = values.status === 'aberta_inscricoes';
        finish(open ? 'Limpeza publicada' : 'Limpeza criada', () => router.replace(open ? `/campaign/${id}/published` : `/campaign/${id}`));
      } catch (e) {
        showServerError(e, values, setError);
      }
    },
    // Um erro num passo anterior: volta lá, para se ver.
    (errors) => {
      const target = steps.findIndex((s) => FIELDS[s].some((field) => errors[field]));
      if (target >= 0) setIndex(target);
    },
  );

  async function next() {
    if (step === 'details') return void publish();
    if (!(await trigger(FIELDS[step], { shouldFocus: true }))) return;
    if (step === 'beach' && !getValues('title')) setValue('title', `Limpeza em ${shortBeach(chosen[0].name)}`);
    setIndex(index + 1);
  }

  const heading = {
    beach: { title: 'Em que praia?', subtitle: 'Podes escolher várias do mesmo distrito.' },
    day: { title: 'Em que dia?', subtitle: chosen.map((b) => b.name).join(', ') },
    time: { title: 'A que horas e onde?', subtitle: startDate ? longDay(startDate) : '' },
    people: { title: 'Quantas pessoas?', subtitle: 'Quando encher, as inscrições fecham sozinhas.' },
    details: { title: 'Últimos detalhes', subtitle: 'É isto que os voluntários vão ler.' },
  }[step];

  return (
    <FormProvider {...form}>
      <Screen
        eyebrow="Nova limpeza"
        {...heading}
        form
        steps={{ step: index + 1, total: steps.length }}
        onLeading={() => (index === 0 ? goBack() : setIndex(index - 1))}
        footer={<Button title={step === 'details' ? 'Publicar limpeza' : 'Continuar'} onPress={() => void next()} loading={formState.isSubmitting} done={done} />}
      >
        {step === 'beach' ? <BeachStep beaches={beaches} /> : null}
        {step === 'day' ? <DayStep /> : null}
        {step === 'time' ? <TimeAndPlaceFields /> : null}
        {step === 'people' ? <PeopleStep /> : null}
        {step === 'details' ? (
          <>
            <DetailFields />
            <MoreOptions beaches={beaches} />
            <FormError>{formState.errors.root?.message}</FormError>
          </>
        ) : null}
      </Screen>
    </FormProvider>
  );
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const MAX_RESULTS = 30;

function useBeachChoice(beaches: Beach[]) {
  const { control } = useFormContext<CampaignValues>();
  const { field, fieldState } = useController({ control, name: 'beachIds' });
  const district = beaches.find((b) => b.id === field.value[0])?.district;
  return {
    selected: field.value,
    error: fieldState.error?.message,
    // A API exige que todas as praias sejam do mesmo distrito.
    available: beaches.filter((b) => !district || districtCodeFromLabel(b.district) === districtCodeFromLabel(district)),
    toggle: (id: string) => field.onChange(field.value.includes(id) ? field.value.filter((v) => v !== id) : [...field.value, id]),
  };
}

function BeachStep({ beaches }: { beaches: Beach[] }) {
  const { selected, error, available, toggle } = useBeachChoice(beaches);
  const [search, setSearch] = useState('');
  const q = plain(search.trim());
  const results = available
    .filter((b) => plain(`${b.name} ${b.municipality}`).includes(q))
    .sort((a, b) => Number(selected.includes(b.id)) - Number(selected.includes(a.id)))
    .slice(0, MAX_RESULTS);
  return (
    <>
      <Field label="Procurar" value={search} onChangeText={setSearch} placeholder="Praia ou concelho" autoCorrect={false} />
      <FormError>{error}</FormError>
      {results.length === 0 ? <EmptyState title="Nenhuma praia encontrada" message="Podes criar uma praia nova no mapa, no botão +." /> : null}
      <View style={{ gap: spacing.sm }}>
        {results.map((b) => {
          const active = selected.includes(b.id);
          return (
            <Card key={b.id} color={active ? palette.sky : undefined} onPress={() => toggle(b.id)} label={`${b.name}${active ? ', escolhida' : ''}`} style={styles.beach}>
              <MiniAwning name={b.name} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={type.bodyMedium}>{b.name}</Text>
                <Text style={type.small}>{placeLabel(b)}</Text>
              </View>
            </Card>
          );
        })}
      </View>
    </>
  );
}

function DayStep() {
  const { control } = useFormContext<CampaignValues>();
  const { field, fieldState } = useController({ control, name: 'startDate' });
  return (
    <>
      <MonthCalendar value={field.value} onChange={field.onChange} />
      <Text style={[type.label, styles.chosenDay]} accessibilityLiveRegion="polite">
        {field.value ? longDay(field.value) : ''}
      </Text>
      <FormError style={{ textAlign: 'center' }}>{fieldState.error?.message}</FormError>
    </>
  );
}

const VACANCY_STEP = 5;

function PeopleStep() {
  const { control } = useFormContext<CampaignValues>();
  const { field, fieldState } = useController({ control, name: 'vacancies' });
  const unlimited = field.value === '';
  const count = Number(field.value) || 0;
  return (
    <>
      {unlimited ? null : (
        <Card color={palette.sky} style={styles.counter}>
          <IconButton icon="minus" label="Menos vagas" elevated size={52} disabled={count <= VACANCY_STEP} onPress={() => field.onChange(String(Math.max(count - VACANCY_STEP, 1)))} />
          <View style={{ alignItems: 'center' }} accessibilityLiveRegion="polite">
            <Text style={type.number}>{count}</Text>
            <Text style={type.body}>vagas</Text>
          </View>
          <IconButton icon="plus" label="Mais vagas" elevated size={52} onPress={() => field.onChange(String(count + VACANCY_STEP))} />
        </Card>
      )}
      <FormError>{fieldState.error?.message}</FormError>
      <Button title={unlimited ? 'Pôr um limite de vagas' : 'Não quero limite'} variant={unlimited ? 'secondary' : 'ghost'} onPress={() => field.onChange(unlimited ? '40' : '')} />
    </>
  );
}

// O que quase nunca muda: vários dias, mais praias e o estado com que a campanha nasce.
function MoreOptions({ beaches }: { beaches: Beach[] }) {
  const { control } = useFormContext<CampaignValues>();
  const [open, setOpen] = useState(false);
  const startDate = useWatch({ control, name: 'startDate' });
  const { field: status } = useController({ control, name: 'status' });
  const { selected, available, toggle } = useBeachChoice(beaches);
  if (!open) return <Button title="Mais opções" variant="ghost" onPress={() => setOpen(true)} />;
  return (
    <>
      <FormDateField control={control} name="endDate" label="Último dia, se durar vários" placeholder="Só um dia" clearable minimumDate={parseISO(startDate)} />
      {available.length > 1 ? (
        <>
          <FieldLabel>Praias</FieldLabel>
          <View style={styles.chips}>
            {available.map((b) => (
              <Chip key={b.id} label={b.name} selected={selected.includes(b.id)} disabled={selected.length === 1 && selected[0] === b.id} onPress={() => toggle(b.id)} />
            ))}
          </View>
        </>
      ) : null}
      <FieldLabel>Estado inicial</FieldLabel>
      <View style={styles.chips}>
        {CAMPAIGN_STATUSES.filter((s) => s.key !== 'concluida' && s.key !== 'cancelada').map((s) => (
          <Chip key={s.key} label={s.label} selected={status.value === s.key} onPress={() => status.onChange(s.key)} />
        ))}
      </View>
      <Text style={[type.small, { color: colors.textSoft }]}>Uma limpeza planeada já aceita inscrições, mas só aparece no mapa quando a abrires.</Text>
    </>
  );
}

const styles = StyleSheet.create({
  beach: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  chosenDay: { textAlign: 'center', marginTop: spacing.xl },
  counter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: radius.card, padding: spacing.xl, minHeight: 220, marginBottom: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xl },
});
