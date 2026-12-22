import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useCampaign } from '@/api/queries';
import { HeroScreen } from '@/components/HeroScreen';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Button, ErrorState, Loading } from '@/components/ui';
import { WasteBars } from '@/components/WasteBars';
import { useAuth } from '@/context/AuthContext';
import { canManage, firstName, formatKg, plural, shortBeach } from '@/lib/domain';
import { colors, palette, spacing, type } from '@/lib/theme';

const toMap = () => router.dismissTo('/');

// "O que fizemos": o resultado de uma limpeza para quem lá esteve.
export default function ResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const { data: campaign, error, isPending, refetch } = useCampaign(id);

  if (!campaign) return <Screen title="Resultado" leading="close">{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;

  const { metrics } = campaign;
  const kg = Number(metrics.totalImpactWeightKg);
  const beach = campaign.beaches[0]?.name ?? 'praia';
  const attended = campaign.viewerRegistration?.attendance === true;
  const toImpact = () => router.dismissTo(canManage(profile) ? '/profile/impact' : '/impact');

  if (campaign.viewerRegistration && !attended) {
    return (
      <HeroScreen heading="Resultado" color={palette.sun} mood="neutral" title="Estiveste lá?" subtitle="A tua presença não foi confirmada" detail={campaign.title} footer={<Button title="Voltar ao mapa" onPress={toMap} />}>
        <Explain title="Fala com quem organizou" text="O organizador ainda pode marcar a tua presença. Só depois conta para o teu Impacto." />
      </HeroScreen>
    );
  }

  if (kg <= 0) {
    return (
      <HeroScreen
        heading="Resultado"
        title={`Obrigado, ${firstName(profile?.name)}`}
        subtitle={`A limpeza de ${shortBeach(beach)} acabou`}
        detail={metrics.attendedCount > 0 ? `${plural(metrics.attendedCount, 'pessoa participou', 'pessoas participaram')}` : undefined}
        footer={
          <>
            <Button title="Voltar ao mapa" onPress={toMap} />
            <Button title="Ver o meu impacto" variant="ghost" onPress={toImpact} />
          </>
        }
      >
        <Explain title="O organizador ainda está a pesar tudo" text="Os quilos aparecem aqui e no teu Impacto assim que forem registados." />
      </HeroScreen>
    );
  }

  const others = metrics.attendedCount - 1;
  return (
    <HeroScreen
        heading="Resultado"
      title={formatKg(kg)}
      subtitle={`a menos na ${beach}`}
      detail={attended ? (others > 0 ? `Tu e mais ${plural(others, 'pessoa', 'pessoas')}` : 'Só com a tua ajuda') : plural(metrics.attendedCount, 'pessoa', 'pessoas')}
      footer={
        <>
          <Button title="Partilhar" onPress={() => router.push(`/campaign/${id}/postcard`)} />
          {attended ? <Button title="Ver a retrospetiva" variant="secondary" onPress={() => router.push(`/campaign/${id}/story`)} /> : null}
          <Button title="Ver o meu impacto" variant="ghost" onPress={toImpact} />
        </>
      }
    >
      <WasteBars rows={metrics.wasteByType} />
    </HeroScreen>
  );
}

function Explain({ title, text }: { title: string; text: string }) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.xl }}>
      <Text style={[type.subheading, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[type.body, { color: colors.textSoft, textAlign: 'center' }]}>{text}</Text>
    </View>
  );
}
