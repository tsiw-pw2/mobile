import { useNetInfo } from '@react-native-community/netinfo';
import { formatDistanceToNowStrict, isToday, isYesterday } from 'date-fns';
import { pt } from 'date-fns/locale';
import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { keys, useMyImpact } from '@/api/queries';
import { StripeChart } from '@/components/Awning';
import { Mascot } from '@/components/Mascot';
import { goBack, Screen } from '@/components/Screen';
import { ShareCard } from '@/components/ShareCard';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Badge, Button, ErrorState, IconButton, Loading } from '@/components/ui';
import { usePullToRefresh, useRefreshOnFocus } from '@/hooks/useRefresh';
import { formatKg, plural } from '@/lib/domain';
import { shareView } from '@/lib/share';
import { colors, palette, spacing, type } from '@/lib/theme';
import { wasteStripes } from '@/lib/waste';

type Props = { bottomSpace: number; leading: 'back' | 'none' };

// O toldo da pessoa: uma risca por tipo de resíduo, a partir do topo do ecrã.
export function ImpactView({ bottomSpace, leading }: Props) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const tray = useTray();
  const { data: impact, dataUpdatedAt, error, isPending, refetch } = useMyImpact();
  const { refreshing, onRefresh } = usePullToRefresh(refetch);
  useRefreshOnFocus([...keys.campaigns, 'impact']);
  const card = useRef<ComponentRef<typeof View>>(null);
  const [sharing, setSharing] = useState(false);

  if (!impact) return <Screen leading={leading}>{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;

  async function share() {
    setSharing(true);
    try {
      await shareView(card);
    } catch (e) {
      tray.error(e);
    } finally {
      setSharing(false);
    }
  }

  const { campaignsCount: count, totalImpactWeightKg: kg } = impact;
  const stripes = wasteStripes(impact.wasteByType);
  const cleanups = plural(count, 'limpeza', 'limpezas');
  const chart = height * 0.46;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingBottom: bottomSpace + spacing.lg }}
        contentInsetAdjustmentBehavior="never"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} progressViewOffset={insets.top} />}
      >
        {stripes.length > 0 ? (
          <StripeChart stripes={stripes} height={chart} />
        ) : (
          <>
            <View style={{ height: 120 + insets.top / 2, flexDirection: 'row' }}>
              {[0, 1, 2, 3, 4].map((i) => (
                <View key={i} style={[styles.emptyStripe, { backgroundColor: i % 2 ? palette.neutral100 : palette.neutral200 }]} />
              ))}
            </View>
            <View style={styles.mascot}>
              <Mascot size={144} mood={count > 0 ? 'happy' : 'neutral'} />
            </View>
          </>
        )}
        <View style={styles.content}>
          <OfflineChip updatedAt={dataUpdatedAt} />
          <Text style={type.number}>{formatKg(kg)}</Text>
          <Text style={styles.text}>
            {count > 0
              ? `recolhidos em grupo, ${count === 1 ? 'na limpeza em que estiveste' : `nas ${cleanups} em que estiveste`}`
              : 'O teu toldo cresce depois da primeira limpeza com presença confirmada.'}
          </Text>
          <View style={styles.actions}>
            {kg > 0 ? <Button title="Partilhar" onPress={() => void share()} loading={sharing} /> : null}
            {count === 0 ? <Button title="Procurar limpezas" onPress={() => router.navigate('/')} /> : null}
            <Button title={count > 1 ? `Ver as ${cleanups}` : 'Ver as tuas limpezas'} variant="secondary" onPress={() => router.push('/profile/cleanups')} />
          </View>
        </View>
      </ScrollView>
      {leading === 'back' ? <IconButton icon="chevron-left" label="Voltar" elevated onPress={goBack} style={[styles.back, { top: insets.top + spacing.sm }]} /> : null}
      {/* Fora do ecrã: só existe para sair como imagem. */}
      <View style={styles.offscreen} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ShareCard ref={card} intro="Já ajudei a tirar" value={formatKg(kg)} text="de lixo das praias" detail={`${cleanups}, ${plural(impact.beachesCount, 'praia', 'praias')}`} />
      </View>
    </View>
  );
}

function OfflineChip({ updatedAt }: { updatedAt: number }) {
  const { isConnected } = useNetInfo();
  if (isConnected !== false) return null;
  const when = isToday(updatedAt) ? 'de hoje' : isYesterday(updatedAt) ? 'de ontem' : `de há ${formatDistanceToNowStrict(updatedAt, { unit: 'day', locale: pt })}`;
  return <Badge icon="wifi-off" tone="sun" label={`Dados ${when}`} style={{ alignSelf: 'center' }} />;
}

const styles = StyleSheet.create({
  emptyStripe: { flex: 1, borderBottomLeftRadius: 999, borderBottomRightRadius: 999 },
  mascot: { alignItems: 'center', paddingTop: 56, paddingBottom: spacing.xl },
  content: { flexGrow: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.xl, gap: spacing.sm },
  text: { ...type.body, color: colors.textSoft, textAlign: 'center', maxWidth: 260 },
  actions: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.lg },
  back: { position: 'absolute', left: spacing.lg },
  offscreen: { position: 'absolute', left: -1000, top: 0 },
});
