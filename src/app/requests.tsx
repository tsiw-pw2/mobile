import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDecideOrganizerRequest, useOrganizerRequests } from '@/api/queries';
import type { AdminOrganizerRequest } from '@/api/types';
import { goBack, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Avatar, Button, Card, EmptyState, ErrorState, Loading } from '@/components/ui';
import { firstName } from '@/lib/domain';
import { colors, palette, radius, shadows, spacing, type } from '@/lib/theme';

// Pedidos para organizar, um de cada vez.
export default function RequestsScreen() {
  const tray = useTray();
  const { data, error, isPending, refetch } = useOrganizerRequests();
  const decide = useDecideOrganizerRequest();
  const [decided, setDecided] = useState(0);

  if (!data) return <Screen>{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;
  const { items: requests, total } = data;
  const [request] = requests;
  if (!request) {
    return (
      <Screen footer={<Button title="Voltar ao resumo" onPress={goBack} />}>
        <EmptyState mood="happy" title="Não há pedidos à espera" message="Os novos pedidos aparecem no resumo." />
      </Screen>
    );
  }

  async function answer(status: 'approved' | 'refused') {
    try {
      await decide.mutateAsync({ id: request.id, status });
      setDecided((n) => n + 1);
    } catch (e) {
      tray.error(e);
      void refetch();
    }
  }

  async function refuse() {
    const confirmed = await tray.ask({
      title: `Recusar o pedido de ${firstName(request.user.name)}?`,
      message: 'Continua a poder participar em limpezas e pode voltar a pedir.',
      confirmLabel: 'Recusar',
      destructive: true,
    });
    if (confirmed) await answer('refused');
  }

  return (
    <Screen
      background={palette.sun}
      elevated
      right={<Text style={[type.bodyMedium, styles.counter]}>{`Pedido ${decided + 1} de ${decided + total}`}</Text>}
      footer={
        <>
          <Button title="Aprovar" onPress={() => void answer('approved')} loading={decide.isPending} />
          <Button title="Recusar" variant="light" onPress={() => void refuse()} disabled={decide.isPending} />
        </>
      }
    >
      <RequestCard request={request} stacked={requests.length > 1} />
    </Screen>
  );
}

function RequestCard({ request: { user, ...request }, stacked }: { request: AdminOrganizerRequest; stacked: boolean }) {
  return (
    <View>
      {stacked ? <View style={styles.behind} /> : null}
      <View style={styles.card}>
        <Avatar name={user.name} size={88} color={palette.sky} />
        <View style={{ alignItems: 'center', gap: spacing.xs }}>
          <Text style={[type.heading, { textAlign: 'center' }]}>{user.name}</Text>
          <Text style={[type.body, { color: colors.textSoft, textAlign: 'center' }]}>
            {request.groupName}, {request.municipality}
          </Text>
        </View>
        <Card style={{ alignSelf: 'stretch' }}>
          <Text style={type.body}>«{request.reason}»</Text>
        </Card>
        <View style={{ flexDirection: 'row', alignSelf: 'stretch' }}>
          <Figure value={String(user.campaignsCount)} label={user.campaignsCount === 1 ? 'limpeza' : 'limpezas'} />
          <Figure value={String(user.beachesCount)} label={user.beachesCount === 1 ? 'praia' : 'praias'} />
          <Figure value={user.createdAt.slice(0, 4)} label="desde" />
        </View>
      </View>
    </View>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={type.label}>{value}</Text>
      <Text style={[type.small, { color: colors.textSoft }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  counter: { position: 'absolute', left: 0, right: 0, textAlign: 'center', pointerEvents: 'none' },
  card: { alignItems: 'center', gap: spacing.xl, padding: spacing.xl, paddingTop: spacing.xxl, borderRadius: radius.sheet, borderCurve: 'continuous', backgroundColor: palette.white, boxShadow: shadows.elevated },
  behind: { position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: -spacing.lg, height: 80, borderRadius: radius.sheet, borderCurve: 'continuous', backgroundColor: palette.sun100 },
});
