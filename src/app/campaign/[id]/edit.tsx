import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { FormProvider, useForm } from 'react-hook-form';
import { StyleSheet } from 'react-native';
import { useCampaign, useUpdateCampaign } from '@/api/queries';
import type { CampaignDetails } from '@/api/types';
import { CampaignFields } from '@/components/CampaignFields';
import { FormError, FormScroll } from '@/components/form';
import { Button, EmptyState, ErrorState, InfoRow, Loading } from '@/components/ui';
import { campaignInformation } from '@/lib/domain';
import { campaignDraft, campaignEditForm, showServerError } from '@/lib/forms';
import { colors, spacing } from '@/lib/theme';

export default function EditCampaignScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: campaign, error, isPending, refetch } = useCampaign(id);

  if (isPending) return <Loading />;
  if (!campaign) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!campaign.permissions.manage) {
    return (
      <EmptyState
        icon="lock-closed-outline"
        title="Sem permissão"
        message="Só o organizador desta campanha ou um administrador a pode editar."
      />
    );
  }
  return <EditForm campaign={campaign} />;
}

function EditForm({ campaign }: { campaign: CampaignDetails }) {
  const update = useUpdateCampaign();
  const form = useForm({
    resolver: zodResolver(campaignEditForm),
    defaultValues: {
      title: campaign.title,
      startDate: campaign.startDate,
      endDate: campaign.endDate === campaign.startDate ? '' : campaign.endDate,
      meetingTime: campaign.meetingTime?.slice(0, 5) ?? '',
      information: campaignInformation(campaign),
      vacancies: campaign.vacancies?.toString() ?? '',
    },
  });

  const save = form.handleSubmit(async (values) => {
    try {
      await update.mutateAsync({ campaign, changes: campaignDraft(values) });
      router.back();
    } catch (e) {
      showServerError(e, values, form.setError);
    }
  });

  const { errors, isSubmitting } = form.formState;
  return (
    <FormProvider {...form}>
      <FormScroll contentContainerStyle={styles.container}>
        <CampaignFields />
        {campaign.beaches.length > 0 ? (
          <InfoRow icon="umbrella-outline" text={`${campaign.beaches.map((b) => b.name).join(', ')}. As praias escolhem-se só ao criar a campanha.`} />
        ) : null}
        <FormError style={styles.error}>{errors.root?.message}</FormError>
        <Button title="Guardar" icon="checkmark" onPress={save} loading={isSubmitting} style={{ marginTop: spacing.lg }} />
      </FormScroll>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: 48 },
  error: { color: colors.danger, fontSize: 13, marginTop: spacing.md, textAlign: 'center' },
});
