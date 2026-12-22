import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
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
import { SPRING_SHEET } from '@/lib/motion';
import { colors, palette, radius, shadows, spacing, type } from '@/lib/theme';

type Props = {
  pin: MapPin;
  campaignId: string;
  registered: boolean;
  onOpenCampaign: (campaignId: string) => void;
  onClose: () => void;
};

const CLOSE_MS = 180;
// Arrasto a partir do qual a folha muda de tamanho.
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
  const sheetHeight = useSharedValue(0);
  const target = expanded ? fullHeight : Math.min(HALF_HEIGHT + insets.bottom, fullHeight);
  const animated = useAnimatedStyle(() => ({ height: sheetHeight.get() }));

  useEffect(() => {
    sheetHeight.set(withSpring(target, SPRING_SHEET));
  }, [target, sheetHeight]);

  function close() {
    sheetHeight.set(
      withTiming(0, { duration: CLOSE_MS }, (finished) => {
        if (finished) runOnJS(onClose)();
      }),
    );
  }

  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 6,
    onPanResponderMove: (_e, g) => sheetHeight.set(Math.min(Math.max(target - g.dy, 0), fullHeight)),
    onPanResponderRelease: (_e, g) => {
      if (g.dy < -DRAG_PX && !expanded) return setExpanded(true);
      if (g.dy > DRAG_PX && expanded) return setExpanded(false);
      if (g.dy > DRAG_PX) return close();
      sheetHeight.set(withSpring(target, SPRING_SHEET));
    },
  });

  return (
    <Animated.View style={[styles.sheet, animated]} accessibilityViewIsModal>
      <View {...pan.panHandlers}>
        <Pressable
          onPress={() => setExpanded((e) => !e)}
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Ver menos' : 'Ver mais'}
          style={styles.handleArea}
        >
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
            {expanded ? <IconButton icon="x" label="Fechar" onPress={close} /> : null}
          </View>
        ) : null}
      </View>

      {isPending ? (
        <Loading />
      ) : !campaign ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} scrollEnabled={expanded}>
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
                      <Row
                        icon="calendar"
                        title={other.title}
                        detail={`Também nesta praia, ${shortDay(other.startDate)}`}
                        onPress={() => onOpenCampaign(other.campaignId)}
                      />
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
                {expanded ? (
                  <Button title="Criar limpeza aqui" variant="secondary" onPress={() => router.push({ pathname: '/campaign/new', params: { beach: pin.beachId } })} />
                ) : null}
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
