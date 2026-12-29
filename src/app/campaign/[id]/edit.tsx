import { zodResolver } from '@hookform/resolvers/zod';
import { parseISO } from 'date-fns';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { useUpdateCampaign } from '@/api/queries';
import type { CampaignDetails } from '@/api/types';
import { DetailFields, TimeAndPlaceFields } from '@/components/CampaignFields';
import { FormDateField, FormError, FormField } from '@/components/form';
import { ManagedCampaign } from '@/components/ManagedCampaign';
import { goBack, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Button } from '@/components/ui';
import { useDone } from '@/hooks/useDone';
import { campaignDraft, campaignEditForm, showServerError } from '@/lib/forms';
import { colors, type } from '@/lib/theme';

export default function EditCampaignScreen() {
  return <ManagedCampaign title="Editar limpeza">{(campaign) => <EditForm campaign={campaign} />}</ManagedCampaign>;
}

function EditForm({ campaign }: { campaign: CampaignDetails }) {
  const update = useUpdateCampaign();
  const { done, finish } = useDone();
  const form = useForm({
    resolver: zodResolver(campaignEditForm),
    defaultValues: {
      title: campaign.title,
      startDate: campaign.startDate,
      endDate: campaign.endDate === campaign.startDate ? '' : campaign.endDate,
      meetingTime: campaign.meetingTime?.slice(0, 5) ?? '',
      endTime: campaign.endTime?.slice(0, 5) ?? '',
      meetingLocation: campaign.meetingLocation,
      information: campaign.description ?? '',
      whatToBring: campaign.whatToBring,
      vacancies: campaign.vacancies?.toString() ?? '',
    },
  });
  const { control, formState } = form;
  const startDate = useWatch({ control, name: 'startDate' });

  const save = form.handleSubmit(async (values) => {
    try {
      await update.mutateAsync({ campaign, changes: campaignDraft(values) });
      finish('Guardado', goBack);
    } catch (e) {
      showServerError(e, values, form.setError);
    }
  });

  return (
    <FormProvider {...form}>
      <Screen title="Editar limpeza" subtitle={campaign.beaches.map((b) => b.name).join(', ')} form footer={<Button title="Guardar" onPress={() => void save()} loading={formState.isSubmitting} done={done} />}>
        <FormDateField control={control} name="startDate" label="Dia" />
        <FormDateField control={control} name="endDate" label="Último dia, se durar vários" placeholder="Só um dia" clearable minimumDate={startDate ? parseISO(startDate) : undefined} />
        <TimeAndPlaceFields />
        <FormField control={control} name="vacancies" label="Vagas" keyboardType="number-pad" placeholder="Sem limite" />
        <DetailFields />
        <Text style={[type.small, { color: colors.textSoft }]}>Quem está inscrito vê as mudanças quando abre a app. As praias escolhem-se só ao criar.</Text>
        <FormError>{formState.errors.root?.message}</FormError>
      </Screen>
    </FormProvider>
  );
}
