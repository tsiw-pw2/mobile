import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useRegistrations } from '@/api/queries';
import type { CampaignDetails } from '@/api/types';
import { ManagedCampaign } from '@/components/ManagedCampaign';
import { CANCELLED, PersonRow } from '@/components/PersonRow';
import { PresenceScanner } from '@/components/PresenceScanner';
import { Text } from '@/components/Text';
import { Button, ProgressBar } from '@/components/ui';
import { spacing, type } from '@/lib/theme';

const PREVIEW = 4;

export default function CheckinScreen() {
  return <ManagedCampaign title="Ler QR" live>{(campaign) => <Checkin campaign={campaign} />}</ManagedCampaign>;
}

function Checkin({ campaign }: { campaign: CampaignDetails }) {
  const { data, hasNextPage, isFetching, isError, fetchNextPage } = useRegistrations(campaign.id);
  const people = data?.items.filter((r) => r.status !== CANCELLED) ?? [];
  const missing = people.filter((r) => r.attendance !== true).length;
  // As pessoas vêm aos poucos: pede mais até ter quem falta marcar.
  useEffect(() => {
    if (missing < PREVIEW && hasNextPage && !isFetching && !isError) void fetchNextPage();
  }, [missing, hasNextPage, isFetching, isError, fetchNextPage]);
  // Primeiro quem falta marcar.
  const preview = [...people].sort((a, b) => Number(a.attendance === true) - Number(b.attendance === true)).slice(0, PREVIEW);
  const { attendedCount, registrationsCount } = campaign.metrics;
  const all = () => router.push(`/campaign/${campaign.id}/people`);
  return (
    <PresenceScanner campaignId={campaign.id} onManual={all}>
      <View style={{ gap: spacing.md }}>
        <Text style={type.heading}>
          {attendedCount} de {registrationsCount} já chegaram
        </Text>
        <ProgressBar value={registrationsCount ? attendedCount / registrationsCount : 0} />
      </View>
      <View style={{ gap: spacing.sm }}>
        {preview.map((r) => (
          <PersonRow key={r.id} campaignId={campaign.id} registration={r} />
        ))}
      </View>
      <Button title="Ver todas as pessoas" variant="secondary" onPress={all} />
    </PresenceScanner>
  );
}
