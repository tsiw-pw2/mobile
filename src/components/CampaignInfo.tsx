import { StyleSheet, View } from 'react-native';
import type { CampaignDetails, PublicCampaign } from '@/api/types';
import { Text } from '@/components/Text';
import { Badge, ProgressBar, Row } from '@/components/ui';
import { daysLabel, enrolledLabel, freePlaces, hoursLabel, placeLabel, vacanciesBadge, whatToBringLabel } from '@/lib/domain';
import { palette, spacing, type } from '@/lib/theme';

// O detalhe público e o de quem tem sessão mostram-se da mesma forma.
export function toPublicCampaign(c: CampaignDetails): PublicCampaign {
  return { ...c, registrationsCount: c.metrics.registrationsCount, organizerName: c.organizer?.entityName ?? c.organizer?.name ?? null };
}

// "28 de 40 inscritos", vagas e barra.
export function EnrolledProgress({ campaign }: { campaign: Pick<PublicCampaign, 'vacancies' | 'registrationsCount' | 'hasStarted'> }) {
  const full = !campaign.hasStarted && freePlaces(campaign) === 0;
  const badge = vacanciesBadge(campaign);
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.between}>
        <Text style={type.smallMedium}>{enrolledLabel(campaign)}</Text>
        {campaign.hasStarted ? null : <Badge {...badge} />}
      </View>
      {campaign.vacancies != null ? (
        <ProgressBar value={campaign.registrationsCount / campaign.vacancies} color={full ? palette.coral : palette.green} />
      ) : null}
    </View>
  );
}

export function CampaignRows({ campaign: c, withKit }: { campaign: PublicCampaign; withKit?: boolean }) {
  const names = c.beaches.map((b) => b.name).join(', ');
  const place = c.beaches[0] ? placeLabel(c.beaches[0]) : '';
  return (
    <>
      <Row icon="calendar" color={palette.sky} title={daysLabel(c)} detail={hoursLabel(c)} />
      <Row icon="map-pin" color={palette.coral} title={c.meetingLocation} detail={[names, place].filter(Boolean).join(', ')} />
      {withKit ? <Row icon="backpack" color={palette.sun} title={whatToBringLabel(c.whatToBring)} detail="Os sacos são dados no local" /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
});
