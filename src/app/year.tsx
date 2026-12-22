import { useLocalSearchParams } from 'expo-router';
import { useRef, type ComponentRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useMyImpact, useMyRegistrations, useParticipatingCampaigns } from '@/api/queries';
import { MiniAwning, StripeChart } from '@/components/Awning';
import { Mascot } from '@/components/Mascot';
import { goBack, Screen } from '@/components/Screen';
import { ShareCard } from '@/components/ShareCard';
import { StoryPlayer, type StorySlide } from '@/components/StoryPlayer';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Button, Card, EmptyState, ErrorState, Loading } from '@/components/ui';
import { formatKg, plural, shortBeach } from '@/lib/domain';
import { shareView } from '@/lib/share';
import { fitFont, palette, radius, spacing, type } from '@/lib/theme';
import { formatNumber, wasteStripes } from '@/lib/waste';

const MAX_BEACHES = 4;

// A retrospetiva do ano inteiro.
export default function YearScreen() {
  const year = Number(useLocalSearchParams<{ year: string }>().year);
  const { width, height } = useWindowDimensions();
  const tray = useTray();
  const card = useRef<ComponentRef<typeof View>>(null);
  const { data: impact, error, isPending, refetch } = useMyImpact(year);
  const history = useMyRegistrations().data?.items ?? [];
  const campaigns = useParticipatingCampaigns().data?.items ?? [];

  if (!impact) return <Screen title="Retrospetiva" leading="close">{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;
  if (impact.campaignsCount === 0) {
    return (
      <Screen title="Retrospetiva" leading="close">
        <EmptyState title={`Ainda não há ${year} para contar`} message="Precisas de uma limpeza com presença confirmada." />
      </Screen>
    );
  }

  const attended = new Set(history.filter((i) => i.attendance === true && i.campaign.startDate.startsWith(String(year))).map((i) => i.campaign.id));
  const beaches = [...new Set(campaigns.filter((c) => attended.has(c.id)).flatMap((c) => c.beach.split(', ')))].slice(0, MAX_BEACHES);
  const kg = impact.totalImpactWeightKg;

  async function share() {
    try {
      await shareView(card);
    } catch (e) {
      tray.error(e);
    }
  }

  const slides: StorySlide[] = [
    {
      key: 'opening',
      background: palette.coral,
      content: (
        <>
          <Text style={type.title}>O teu</Text>
          <Text style={styles.year} adjustsFontSizeToFit numberOfLines={1}>
            {year}
          </Text>
          <Text style={[type.title, { marginBottom: spacing.xl }]}>na praia</Text>
          <View style={styles.beaches}>
            {beaches.map((name) => (
              <Card key={name} color={palette.white} style={styles.beach}>
                <MiniAwning name={name} size={56} />
                <Text style={[type.label, { textAlign: 'center' }]} numberOfLines={1}>
                  {shortBeach(name)}
                </Text>
              </Card>
            ))}
          </View>
          <View style={{ flex: 1 }} />
          <Text style={type.bodyMedium}>Toca para começar</Text>
        </>
      ),
    },
    {
      key: 'count',
      background: palette.sky,
      content: (
        <>
          <Text style={type.title}>Estiveste em</Text>
          <Text style={styles.giant}>{impact.campaignsCount}</Text>
          <Text style={type.title}>
            {impact.campaignsCount === 1 ? 'limpeza' : 'limpezas'}, em {plural(impact.beachesCount, 'praia', 'praias')}
          </Text>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Mascot size={190} stripes={[palette.white, palette.sand, palette.coral]} />
          </View>
        </>
      ),
    },
  ];
  if (kg > 0) {
    slides.push(
      {
        key: 'weight',
        background: palette.sun,
        content: (
          <>
            <Text style={type.title}>Com os teus grupos, tiraste da areia</Text>
            <Text style={[styles.strong, fitFont(formatNumber(kg, 0), width - spacing.xl * 2, 180), { marginTop: height * 0.12 }]} adjustsFontSizeToFit numberOfLines={1}>
              {formatNumber(kg, 0)}
            </Text>
            <Text style={type.number}>quilos de lixo</Text>
          </>
        ),
      },
      {
        key: 'awning',
        background: palette.white,
        backdrop: (
          <View style={styles.backdrop}>
            <StripeChart stripes={wasteStripes(impact.wasteByType)} height={height * 0.66} />
          </View>
        ),
        content: (
          <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: spacing.xl }}>
            <Text style={type.title}>Este é o teu toldo de {year}</Text>
          </View>
        ),
      },
    );
  }
  slides.push({
    key: 'share',
    background: palette.green,
    content: ({ restart }) => (
      <>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ShareCard ref={card} intro={`Em ${year}, ajudei a tirar`} value={formatKg(kg)} text="de lixo das praias" detail={`${plural(impact.campaignsCount, 'limpeza', 'limpezas')}, ${plural(impact.beachesCount, 'praia', 'praias')}`} />
        </View>
        <View style={{ gap: spacing.sm }}>
          <Button title="Partilhar" onPress={() => void share()} />
          <Button title="Ver de novo" variant="light" onPress={restart} />
          <Button title="Voltar às limpezas" variant="ghost" onPress={goBack} />
        </View>
      </>
    ),
  });
  return <StoryPlayer title="Retrospetiva" slides={slides} />;
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0 },
  year: { fontWeight: '500', fontSize: 140, lineHeight: 144, letterSpacing: -5 },
  strong: { fontWeight: '500' },
  giant: { fontWeight: '500', fontSize: 180, lineHeight: 188, letterSpacing: -6 },
  beaches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  beach: { width: '48.5%', alignItems: 'center', gap: spacing.md, borderRadius: radius.card, paddingVertical: 20 },
});
