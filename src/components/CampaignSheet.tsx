import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, PanResponder, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import Animated, { SlideInDown, SlideOutDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePublicCampaign } from '@/api/queries';
import type { MapPin } from '@/api/types';
import { MiniAwning } from '@/components/Awning';
import { CampaignRows, EnrolledProgress } from '@/components/CampaignInfo';
import { EnrollAction } from '@/components/EnrollAction';
import { Text } from '@/components/Text';
import { Button, Card, ErrorState, IconButton, Loading, Row } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { canManage, shortDay } from '@/lib/domain';
import { DRAWER_CLOSE, DRAWER_OPEN, SPRING_SHEET } from '@/lib/motion';
import { colors, palette, radius, shadows, spacing, type } from '@/lib/theme';

type Props = {
  pin: MapPin;
  campaignId: string;
  registered: boolean;
  onOpenCampaign: (campaignId: string) => void;
  onClose: () => void;
};

// Sobe ao aparecer e desce sempre que sai, seja qual for o botão que a fecha.
const ENTER = SlideInDown.duration(DRAWER_OPEN.duration).easing(DRAWER_OPEN.easing);
const EXIT = SlideOutDown.duration(DRAWER_CLOSE.duration).easing(DRAWER_CLOSE.easing);
// Arrasto a partir do qual a folha muda de tamanho ou fecha.
const DRAG_PX = 60;
const HALF_HEIGHT = 470;

// Folha da campanha por cima do mapa: a meio com o essencial, aberta com tudo.
export function CampaignSheet({ pin, campaignId, registered, onOpenCampaign, onClose }: Props) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const manages = canManage(useAuth().profile);
  const { data: campaign, error, isPending, refetch } = usePublicCampaign(campaignId);
  const [expanded, setExpanded] = useState(false);

  const fullHeight = height - insets.top - 56;
  const halfHeight = Math.min(HALF_HEIGHT + insets.bottom, fullHeight);
  const target = expanded ? fullHeight : halfHeight;
  const sheetHeight = useSharedValue(target);
  const scrollY = useSharedValue(0);
  const scroll = useRef<ScrollViewInstance>(null);
  const animated = useAnimatedStyle(() => ({ height: sheetHeight.get() }));

  useEffect(() => {
    sheetHeight.set(withSpring(target, SPRING_SHEET));
  }, [target, sheetHeight]);

  const latest = useRef({ expanded, target, fullHeight, halfHeight, onClose });
  useEffect(() => {
    latest.current = { expanded, target, fullHeight, halfHeight, onClose };
  });

  // Botão de voltar do Android: fecha a folha em vez de sair do mapa.
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      latest.current.onClose();
      return true;
    });
    return () => back.remove();
  }, []);

  function resize(next: boolean) {
    // A meio, o conteúdo não desliza: volta ao início para não ficar cortado.
    if (!next) scroll.current?.scrollTo({ y: 0, animated: false });
    setExpanded(next);
  }

  // Criados uma só vez: se a limpeza acabar de carregar a meio de um arrasto, o gesto continua de onde ia.
  // eslint-disable-next-line react-hooks/refs -- os gestos só leem a ref quando o dedo mexe, nunca ao desenhar
  const [pans] = useState(() => {
    const settle = () => sheetHeight.set(withSpring(latest.current.target, SPRING_SHEET));
    const create = (canStart: (dy: number) => boolean) =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx) && canStart(g.dy),
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_e, g) => sheetHeight.set(Math.min(Math.max(latest.current.target - g.dy, 0), latest.current.fullHeight)),
        onPanResponderRelease: (_e, g) => {
          const now = latest.current;
          if (g.dy < -DRAG_PX && !now.expanded) return setExpanded(true);
          // Largada abaixo de meio fecha, mesmo que estivesse aberta; antes disso, volta a meio.
          if (g.dy > DRAG_PX && now.target - g.dy < now.halfHeight - DRAG_PX) return now.onClose();
          if (g.dy > DRAG_PX && now.expanded) {
            scroll.current?.scrollTo({ y: 0, animated: false });
            return setExpanded(false);
          }
          settle();
        },
        onPanResponderTerminate: settle,
      }).panHandlers;
    return {
      header: create(() => true),
      // Aberta, o conteúdo desliza: só puxa a folha quando está no início e o gesto é para baixo.
      content: create((dy) => !latest.current.expanded || (dy > 0 && scrollY.get() <= 0)),
    };
  });

  return (
    <Animated.View entering={ENTER} exiting={EXIT} style={[styles.sheet, animated]} accessibilityViewIsModal {...pans.content}>
      <View {...pans.header}>
        <Pressable onPress={() => resize(!expanded)} accessibilityRole="button" accessibilityLabel={expanded ? 'Ver menos' : 'Ver mais'} style={styles.handleArea}>
          <View style={styles.handle} />
        </Pressable>
        {campaign ? (
          <View style={styles.header}>
            {expanded ? null : <MiniAwning name={pin.beachName} size={56} />}
            <View style={{ flex: 1, gap: spacing.xs }}>
              <Text style={expanded ? type.heading : type.subheading} accessibilityRole="header">
                {campaign.title}
              </Text>
              {campaign.organizerName ? <Text style={styles.soft}>Organizada por {campaign.organizerName}</Text> : null}
            </View>
            {expanded ? <IconButton icon="x" label="Fechar" onPress={onClose} /> : null}
          </View>
        ) : null}
      </View>

      {isPending ? (
        <Loading />
      ) : !campaign ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <ScrollView
            ref={scroll}
            style={{ flex: 1 }}
            contentContainerStyle={styles.content}
            scrollEnabled={expanded}
            bounces={false}
            overScrollMode="never"
            scrollEventThrottle={16}
            onScroll={(e) => scrollY.set(e.nativeEvent.contentOffset.y)}
          >
            <EnrolledProgress campaign={campaign} />
            {expanded ? (
              <>
                <Card>
                  <CampaignRows campaign={campaign} withKit />
                </Card>
                {campaign.description && campaign.description !== campaign.meetingLocation ? (
                  <View style={{ gap: spacing.sm }}>
                    <Text style={type.label}>Sobre a campanha</Text>
                    <Text style={styles.description}>{campaign.description}</Text>
                  </View>
                ) : null}
                {registered || manages ? (
                  <Card style={{ paddingVertical: spacing.sm }}>
                    <Row icon="message" title="Página da campanha" detail="Recolhas, comentários e inscrição" onPress={() => router.push(`/campaign/${campaign.id}`)} />
                  </Card>
                ) : null}
                {[{ ...pin, meetingTime: pin.meetingTime }, ...pin.otherCampaigns]
                  .filter((other) => other.campaignId !== campaignId)
                  .map((other) => (
                    <Card key={other.campaignId} style={{ paddingVertical: spacing.sm }}>
                      <Row icon="calendar" title={other.title} detail={`Também nesta praia, ${shortDay(other.startDate)}`} onPress={() => onOpenCampaign(other.campaignId)} />
                    </Card>
                  ))}
              </>
            ) : (
              <View>
                <CampaignRows campaign={campaign} />
              </View>
            )}
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
            {manages && !registered ? (
              <>
                <Button title="Ver a campanha" onPress={() => router.push(`/campaign/${campaign.id}`)} />
                {expanded ? <Button title="Criar limpeza aqui" variant="secondary" onPress={() => router.push({ pathname: '/campaign/new', params: { beach: pin.beachId } })} /> : null}
              </>
            ) : (
              <EnrollAction key={campaign.id} campaign={campaign} registered={registered} onEnrollFailed={() => void refetch()} />
            )}
          </View>
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: palette.white,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderCurve: 'continuous',
    boxShadow: shadows.sheet,
    overflow: 'hidden',
  },
  handleArea: { height: 28, alignItems: 'center', paddingTop: spacing.sm },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: palette.neutral300 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  soft: { ...type.small, color: colors.textSoft },
  description: { ...type.body, color: colors.textSoft },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.xl },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm },
});
