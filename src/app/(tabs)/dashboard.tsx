import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { keys, useAttention, useDashboard } from '@/api/queries';
import type { Attention } from '@/api/types';
import { StripeChart } from '@/components/Awning';
import { Drawer } from '@/components/Drawer';
import { Icon, type IconName } from '@/components/Icon';
import { NumbersDetail } from '@/components/NumbersDetail';
import { Screen, ScreenHeader } from '@/components/Screen';
import { useTabBarSpace } from '@/components/TabBar';
import { Text } from '@/components/Text';
import { Button, Card, EmptyState, ErrorState, isOffline, Loading, OfflineNotice } from '@/components/ui';
import { usePullToRefresh, useRefreshOnFocus } from '@/hooks/useRefresh';
import { dayMonth, formatKg, plural } from '@/lib/domain';
import { colors, palette, radius, spacing, type } from '@/lib/theme';
import { formatNumber, wasteStripes } from '@/lib/waste';

const things = (count: number) => `${plural(count, 'coisa', 'coisas')} à tua espera`;
const taskCount = (a: Attention) => Number(a.organizerRequests.total > 0) + Number(a.withoutWaste.length > 0) + Number(a.full.length > 0);

// O que precisa do administrador; os totais da Mariva ficam a um toque.
export default function DashboardScreen() {
  const tabBar = useTabBarSpace();
  const [showTotals, setShowTotals] = useState(false);
  const { data, error, isPending, refetch } = useAttention();
  const { refreshing, onRefresh } = usePullToRefresh(refetch);
  useRefreshOnFocus(keys.admin);

  if (!data) {
    if (isPending) return <Screen title="Resumo" leading="none"><Loading /></Screen>;
    return (
      <Screen title="Resumo" leading="none" bottomSpace={tabBar}>
        {isOffline(error) ? (
          <EmptyState mood="sad" title="Não conseguimos ver o que há para tratar" message="Precisas de internet para aprovar pedidos." action={{ title: 'Tentar outra vez', onPress: () => void refetch() }} />
        ) : (
          <ErrorState error={error} onRetry={() => void refetch()} />
        )}
      </Screen>
    );
  }

  const count = taskCount(data);
  if (showTotals) return <Totals totals={data.totals} tasks={count} onTasks={() => setShowTotals(false)} />;

  const { organizerRequests, withoutWaste, full } = data;
  const [firstGroup] = organizerRequests.groupNames;
  const others = organizerRequests.total - 1;
  return (
    <Screen
      title="Resumo"
      leading="none"
      bottomSpace={tabBar}
      contentStyle={{ gap: spacing.md }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <OfflineNotice />
      {organizerRequests.total > 0 ? (
        <Task
          color={palette.sun}
          icon="flag"
          title={plural(organizerRequests.total, 'pedido para organizar', 'pedidos para organizar')}
          text={others > 0 ? `${firstGroup} e mais ${others === 1 ? 'um' : others}` : firstGroup}
          button="Ver pedidos"
          onPress={() => router.push('/requests')}
        />
      ) : null}
      {withoutWaste.length > 0 ? (
        <Task
          color={palette.sky}
          icon="package"
          title={plural(withoutWaste.length, 'limpeza sem resíduos', 'limpezas sem resíduos')}
          text={`${withoutWaste[0].title}, ${dayMonth(withoutWaste[0].startDate)}`}
          button="Abrir"
          onPress={() => router.push(`/campaign/${withoutWaste[0].id}`)}
        />
      ) : null}
      {full.length > 0 ? (
        <Task
          color={palette.green}
          icon="users"
          title={plural(full.length, 'limpeza lotada', 'limpezas lotadas')}
          text={`${full[0].title}, ${dayMonth(full[0].startDate)}`}
          button="Abrir"
          onPress={() => router.push(`/campaign/${full[0].id}`)}
        />
      ) : null}
      {count === 0 ? <EmptyState mood="happy" title="Não há nada à tua espera" message="Quando houver pedidos ou limpezas sem resíduos, aparecem aqui." /> : null}
      <Button title="Ver os números da Mariva" variant="secondary" onPress={() => setShowTotals(true)} />
    </Screen>
  );
}

type TaskProps = { color: string; icon: IconName; title: string; text?: string; button: string; onPress: () => void };

function Task({ color, icon, title, text, button, onPress }: TaskProps) {
  return (
    <Card color={color} style={styles.task}>
      <View style={styles.row}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text style={type.subheading}>{title}</Text>
          <Text style={type.small}>{text}</Text>
        </View>
        <Icon name={icon} />
      </View>
      <Button title={button} onPress={onPress} />
    </Card>
  );
}

// O toldo da Mariva: tudo o que já se recolheu.
function Totals({ totals, tasks, onTasks }: { totals: Attention['totals']; tasks: number; onTasks: () => void }) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const tabBar = useTabBarSpace();
  const stripes = wasteStripes(totals.wasteByType);
  const [showDetail, setShowDetail] = useState(false);
  return (
    <View style={{ flex: 1, paddingTop: insets.top + spacing.sm, backgroundColor: colors.background }}>
      <ScreenHeader title="Números da Mariva" leading="none" />
      <ScrollView contentInsetAdjustmentBehavior="never" contentContainerStyle={{ flexGrow: 1, paddingBottom: tabBar + spacing.xl }}>
        {stripes.length > 0 ? <StripeChart stripes={stripes} height={height * 0.4} /> : null}
        <View style={styles.totals}>
          <Text style={[type.number, { textAlign: 'center' }]}>{formatKg(totals.totalImpactWeightKg)}</Text>
          <Card style={styles.figures}>
            <Figure value={totals.campaignCount} label="campanhas" />
            <Figure value={totals.userCount} label="pessoas" />
            <Figure value={totals.beachCount} label="praias" />
          </Card>
          <Button title={tasks > 0 ? things(tasks) : 'Voltar ao resumo'} onPress={onTasks} />
          <Button title="Ver mais informações" variant="ghost" onPress={() => setShowDetail(true)} />
        </View>
      </ScrollView>
      <Drawer title="Mais informações" open={showDetail} onClose={() => setShowDetail(false)}>
        {(close) => <Detail onOpenCampaign={(id) => close(() => router.push(`/campaign/${id}`))} />}
      </Drawer>
    </View>
  );
}

// Só pede os números quando o painel abre.
function Detail({ onOpenCampaign }: { onOpenCampaign: (id: string) => void }) {
  const { data, error, isPending, refetch } = useDashboard();
  if (data) return <NumbersDetail data={data} onOpenCampaign={onOpenCampaign} />;
  return isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />;
}

function Figure({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={type.label}>{formatNumber(value)}</Text>
      <Text style={[type.small, { color: colors.textSoft }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  task: { gap: spacing.xl, padding: 20, borderRadius: radius.card },
  row: { flexDirection: 'row', gap: spacing.md },
  totals: { flexGrow: 1, justifyContent: 'flex-end', gap: spacing.md, padding: spacing.lg, paddingTop: spacing.xl },
  figures: { flexDirection: 'row', paddingVertical: 20, borderRadius: radius.card },
});
