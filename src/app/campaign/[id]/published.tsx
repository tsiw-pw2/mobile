import { router } from 'expo-router';
import { View } from 'react-native';
import { Mascot } from '@/components/Mascot';
import { ManagedCampaign } from '@/components/ManagedCampaign';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { AwningCard, Badge, Button, IconButton } from '@/components/ui';
import { hoursLabel, longDay, shortDay, vacanciesBadge } from '@/lib/domain';
import { shareText } from '@/lib/share';
import { palette, spacing, type } from '@/lib/theme';

export default function PublishedScreen() {
  return (
    <ManagedCampaign>
      {(campaign) => {
        const beach = campaign.beaches[0]?.name ?? '';
        const invite = `${campaign.title}, ${longDay(campaign.startDate)}, ${hoursLabel(campaign).toLowerCase()}. ${campaign.meetingLocation}, ${beach}. Procura-a no mapa da Mariva para te inscreveres.`;
        return (
          <Screen
            leading="none"
            background={palette.green}
            right={
              <View style={{ flex: 1 }}>
                <IconButton icon="x" label="Fechar" elevated onPress={() => router.dismissTo('/')} />
              </View>
            }
            footer={
              <>
                <Button title="Partilhar" onPress={() => void shareText(invite)} />
                <Button title="Ver a campanha" variant="ghost" onPress={() => router.replace(`/campaign/${campaign.id}`)} />
              </>
            }
          >
            <View style={{ alignItems: 'center', gap: spacing.xl, marginBottom: spacing.xl }}>
              <Mascot size={128} />
              <Text style={type.title} accessibilityRole="header">
                Está publicada
              </Text>
            </View>
            <AwningCard style={{ marginHorizontal: spacing.lg }}>
              <View style={{ padding: 20, gap: spacing.md }}>
                <Text style={type.subheading}>{campaign.title}</Text>
                <View>
                  <Text style={type.bodyMedium}>
                    {shortDay(campaign.startDate)}, {hoursLabel(campaign).toLowerCase()}
                  </Text>
                  <Text style={type.small}>{campaign.meetingLocation}</Text>
                </View>
                <Badge {...vacanciesBadge({ vacancies: campaign.vacancies, registrationsCount: campaign.metrics.registrationsCount })} />
              </View>
            </AwningCard>
          </Screen>
        );
      }}
    </ManagedCampaign>
  );
}
