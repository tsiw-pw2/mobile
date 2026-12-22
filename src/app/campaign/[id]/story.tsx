import { useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useCampaign, useMyImpact, useMyRegistrations } from '@/api/queries';
import type { CampaignDetails } from '@/api/types';
import { ScallopedAwning, StripeChart } from '@/components/Awning';
import { Mascot } from '@/components/Mascot';
import { goBack, Screen } from '@/components/Screen';
import { ShareCard } from '@/components/ShareCard';
import { BottleGrid, FaceGrid } from '@/components/StoryArt';
import { StoryPlayer, type StorySlide } from '@/components/StoryPlayer';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Button, Card, ErrorState, IconCircle, Loading } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { dayMonth, durationHours, formatKg, fullDate, plural, WEEKDAYS } from '@/lib/domain';
import { shareView } from '@/lib/share';
import { fitFont, palette, radius, spacing, type } from '@/lib/theme';
import { bottlesFor, formatNumber, hoursInWords, wasteKind, wasteSentence, wasteStripes } from '@/lib/waste';

export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: campaign, error, isPending, refetch } = useCampaign(id);
  if (!campaign) return <Screen title="Retrospetiva" leading="close">{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;
  return <CampaignStory campaign={campaign} />;
}

function CampaignStory({ campaign }: { campaign: CampaignDetails }) {
  const { width, height } = useWindowDimensions();
  const impact = useMyImpact().data;
  const history = useMyRegistrations();
  const tray = useTray();
  const signedIn = useAuth().profile != null;
  const card = useRef<ComponentRef<typeof View>>(null);
  const [guess, setGuess] = useState<string | null>(null);

  const { metrics } = campaign;
  const kg = Number(metrics.totalImpactWeightKg);
  const people = Math.max(metrics.attendedCount, 1);
  const attended = signedIn && campaign.viewerRegistration?.attendance === true;
  const beach = campaign.beaches[0]?.name ?? 'praia';
  const [year, month, day] = campaign.startDate.slice(0, 10).split('-').map(Number);
  const weekday = new Date(year, month - 1, day).getDay();
  // "deste sábado", "desta segunda-feira"
  const which = `${weekday === 0 || weekday === 6 ? 'deste' : 'desta'} ${WEEKDAYS[weekday].toLowerCase()}`;
  const inner = width - spacing.xl * 2;

  const opening: StorySlide = {
    key: 'opening',
    background: palette.sun,
    backdrop: (
      <View style={styles.backdrop}>
        <ScallopedAwning height={height * 0.4} />
      </View>
    ),
    content: (
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Text style={styles.big}>Lembras-te {which}?</Text>
        <Text style={[type.body, { marginTop: spacing.sm, marginBottom: height * 0.12 }]}>
          {beach}, {dayMonth(campaign.startDate)}
        </Text>
        <Text style={type.bodyMedium}>Toca para começar</Text>
      </View>
    ),
  };

  if (kg <= 0) {
    return (
      <StoryPlayer
        title="Retrospetiva"
        slides={[
          opening,
          {
            key: 'waiting',
            background: palette.sun,
            content: (
              <>
                <Text style={styles.big}>Fomos {plural(people, 'pessoa', 'pessoas')}</Text>
                <Text style={[type.label, { marginTop: spacing.lg }]}>O peso ainda não foi registado. Volta mais tarde, há mais para contar.</Text>
                <View style={styles.center}>
                  <Mascot size={190} mood="neutral" />
                </View>
                <Button title="Voltar às limpezas" onPress={goBack} />
              </>
            ),
          },
        ]}
      />
    );
  }

  const types = [...metrics.wasteByType].filter((t) => t.weightKg > 0).sort((a, b) => b.weightKg - a.weightKg);
  const [top] = types;
  const options = types
    .slice(0, 4)
    .map((t) => t.typeName)
    .sort((a, b) => a.localeCompare(b, 'pt'));
  const bottles = bottlesFor(kg);
  const each = kg / people;
  const weight = formatNumber(kg, kg >= 10 ? 0 : 1);
  const share = top ? top.weightKg / kg : 0;
  const cleanups = history.data?.items.filter((i) => i.attendance === true) ?? [];
  // Só se sabe a posição desta limpeza com o histórico todo carregado.
  const position = history.data && !history.hasNextPage ? cleanups.filter((i) => i.campaign.startDate <= campaign.startDate).length : null;

  async function shareCard() {
    try {
      await shareView(card);
    } catch (e) {
      tray.error(e);
    }
  }

  const slides: StorySlide[] = [
    opening,
    {
      key: 'people',
      background: palette.sky,
      content: (
        <>
          <Text style={type.title}>Fomos</Text>
          <Text style={styles.huge}>{people}</Text>
          <Text style={[type.heading, { marginBottom: spacing.xl }]}>{people === 1 ? 'pessoa no areal' : 'pessoas no areal'}</Text>
          <FaceGrid count={people} width={inner} withYou={attended} />
        </>
      ),
    },
    {
      key: 'weight',
      background: palette.coral,
      content: (
        <>
          <Text style={type.title}>{hoursInWords(durationHours(campaign))}, tirámos da areia</Text>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Text style={[styles.strong, fitFont(weight, inner, 220)]} adjustsFontSizeToFit numberOfLines={1}>
              {weight}
            </Text>
            <Text style={styles.big}>quilos de lixo</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Mascot size={110} stripes={[palette.sky, palette.sand, palette.sun]} />
          </View>
        </>
      ),
    },
    {
      key: 'bottles',
      background: palette.sun100,
      content: (
        <>
          <Text style={[type.title, { marginBottom: spacing.xl }]}>
            É o peso de {bottles === 1 ? 'uma garrafa de água cheia' : `${formatNumber(bottles)} garrafas de água cheias`}
          </Text>
          <View style={{ flex: 1 }}>
            <BottleGrid count={bottles} width={inner} height={height * 0.52} />
          </View>
          <Text style={type.bodyMedium}>Das de litro e meio.</Text>
        </>
      ),
    },
  ];

  if (options.length > 1) {
    slides.push({
      key: 'guess',
      background: palette.green,
      locked: true,
      content: ({ next }) => (
        <>
          <Text style={[styles.big, { marginBottom: spacing.xl }]}>O que apareceu mais?</Text>
          <View style={styles.options}>
            {options.map((name) => (
              <Card
                key={name}
                color={palette.white}
                label={name}
                style={styles.option}
                onPress={() => {
                  setGuess(name);
                  next();
                }}
              >
                <IconCircle icon={wasteKind(name).icon} color={wasteKind(name).color} size={56} />
                <Text style={type.subheading}>{name}</Text>
              </Card>
            ))}
          </View>
          <Text style={type.bodyMedium}>Escolhe uma</Text>
        </>
      ),
    });
  }

  if (top) {
    const { verb, noun } = wasteSentence(top.typeName);
    const reaction = guess == null ? '' : guess === top.typeName ? 'Acertaste. ' : 'Quase. ';
    slides.push({
      key: 'answer',
      background: palette.white,
      backdrop: <View style={[styles.backdrop, { height: height * 0.88, backgroundColor: palette.sky, borderBottomLeftRadius: width / 2, borderBottomRightRadius: width / 2 }]} />,
      content: (
        <View style={{ alignItems: 'center', paddingTop: spacing.sm }}>
          <Text style={type.heading}>{reaction ? `${reaction}${verb}` : verb}</Text>
          <Text style={[styles.strong, fitFont(noun, inner, 108), { textAlign: 'center' }]} adjustsFontSizeToFit numberOfLines={1}>
            {noun}
          </Text>
          <Text style={[type.number, { marginTop: spacing.xl }]}>{formatKg(top.weightKg)}</Text>
          <Text style={[type.label, { textAlign: 'center', maxWidth: 240, marginBottom: height * 0.07 }]}>
            {share > 0.5 ? 'mais de metade de tudo o que apanhámos' : `${Math.round(share * 100)}% de tudo o que apanhámos`}
          </Text>
          <Mascot size={170} stripes={[palette.white, palette.sand, palette.coral]} />
        </View>
      ),
    });
    slides.push({
      key: 'awning',
      background: palette.white,
      backdrop: (
        <View style={styles.backdrop}>
          <StripeChart stripes={wasteStripes(metrics.wasteByType)} height={height * 0.66} />
        </View>
      ),
      content: (
        <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: spacing.xl }}>
          <Text style={type.title}>Este é o toldo que fizemos</Text>
          {attended ? <Text style={[type.body, { marginTop: spacing.md }]}>Já faz parte do teu.</Text> : null}
        </View>
      ),
    });
  }

  slides.push(
    {
      key: 'each',
      background: palette.neutral950,
      dark: true,
      content: (
        <>
          <Text style={[type.title, { color: palette.white }]}>Dá</Text>
          <Text style={[styles.strong, fitFont(formatKg(each), inner, 108), { color: palette.sun }]} adjustsFontSizeToFit numberOfLines={1}>
            {formatKg(each)}
          </Text>
          <Text style={[type.heading, { color: palette.white, marginBottom: spacing.xxl }]}>por pessoa, em média</Text>
          {attended && impact ? (
            <Card color={palette.coral} style={{ borderRadius: radius.sheet, padding: spacing.xl }}>
              {position ? (
                <>
                  <Text style={type.label}>E foi a tua</Text>
                  <Text style={styles.huge}>{position}.ª</Text>
                  <Text style={[type.subheading, { marginBottom: spacing.xl }]}>limpeza</Text>
                </>
              ) : null}
              <Text style={type.body}>Já vais em {formatKg(impact.totalImpactWeightKg)} com os teus grupos.</Text>
            </Card>
          ) : null}
        </>
      ),
    },
    {
      key: 'share',
      background: palette.green,
      content: ({ restart }) => (
        <>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <ShareCard ref={card} intro="" value={formatKg(kg)} text={`a menos na ${beach}`} detail={fullDate(campaign.startDate)}>
              <View style={styles.stats}>
                <Stat value={String(people)} label={people === 1 ? 'pessoa' : 'pessoas'} />
                {top ? <Stat value={formatKg(top.weightKg)} label={`de ${top.typeName.toLowerCase()}`} /> : null}
                <Stat value={formatNumber(bottles)} label="garrafas em peso" />
                <Stat value={formatKg(each)} label="por pessoa" />
              </View>
            </ShareCard>
          </View>
          <View style={{ gap: spacing.sm }}>
            <Button title="Partilhar" onPress={() => void shareCard()} />
            <Button title="Ver de novo" variant="light" onPress={restart} />
          </View>
        </>
      ),
    },
  );

  return <StoryPlayer title="Retrospetiva" slides={slides} />;
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ width: '45%' }}>
      <Text style={type.label}>{value}</Text>
      <Text style={type.caption}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0 },
  big: { fontWeight: '500', fontSize: 48, lineHeight: 50, letterSpacing: -1.2 },
  huge: { fontWeight: '500', fontSize: 108, lineHeight: 116, letterSpacing: -3.2 },
  strong: { fontWeight: '500' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginHorizontal: -spacing.sm, marginBottom: spacing.xl },
  option: { width: '48.5%', aspectRatio: 1, justifyContent: 'space-between', borderRadius: radius.card, padding: 20 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.lg },
});
