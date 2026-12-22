import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CampaignDetails } from '@/api/types';
import { Text } from '@/components/Text';
import { AwningCard, Perforation } from '@/components/ui';
import { shortDay } from '@/lib/domain';
import { spacing, type } from '@/lib/theme';

type Props = {
  campaign: Pick<CampaignDetails, 'title' | 'startDate' | 'meetingTime' | 'meetingLocation'>;
  background: string;
  children: ReactNode;
};

// Bilhete de uma limpeza: toldo, dados, picotado e o que vier por baixo (QR ou carimbo).
export function Ticket({ campaign, background, children }: Props) {
  return (
    <AwningCard style={{ marginHorizontal: spacing.lg }}>
      <View style={styles.top}>
        <Text style={type.subheading} numberOfLines={3}>
          {campaign.title}
        </Text>
        <View>
          <Text style={type.bodyMedium}>{[shortDay(campaign.startDate), campaign.meetingTime?.slice(0, 5)].filter(Boolean).join(', ')}</Text>
          <Text style={type.small}>{campaign.meetingLocation}</Text>
        </View>
      </View>
      <Perforation background={background} />
      <View style={styles.bottom}>{children}</View>
    </AwningCard>
  );
}

const styles = StyleSheet.create({
  top: { padding: 20, paddingBottom: spacing.sm, gap: spacing.md },
  bottom: { alignItems: 'center', padding: 20, paddingTop: spacing.sm, gap: spacing.xs },
});
