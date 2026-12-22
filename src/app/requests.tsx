import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDecideOrganizerRequest, useOrganizerRequests } from '@/api/queries';
import type { AdminOrganizerRequest } from '@/api/types';
import { goBack, Screen } from '@/components/Screen';
import { SwipeCard, type SwipeCardHandle } from '@/components/SwipeCard';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Avatar, Button, Card, EmptyState, ErrorState, Loading } from '@/components/ui';
import { firstName } from '@/lib/domain';
import { DRAWER_CLOSE } from '@/lib/motion';
import { colors, palette, radius, shadows, spacing, type } from '@/lib/theme';

// Pedidos para organizar, um de cada vez: deslizar para a direita aprova, para a esquerda recusa.
export default function RequestsScreen() {
  const tray = useTray();
  const { data, error, isPending, refetch } = useOrganizerRequests();
  const decide = useDecideOrganizerRequest();
  const [decided, setDecided] = useState<string[]>([]);
  const [answering, setAnswering] = useState(false);
  const card = useRef<SwipeCardHandle>(null);

  if (!data) return <Screen title="Pedidos">{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;
  // Um pedido respondido sai logo, sem esperar que a lista volte da API.
  const requests = data.items.filter((r) => !decided.includes(r.id));
  const waiting = data.total - (data.items.length - requests.length);
  const [request] = requests;
  if (!request) {
    return (
      <Screen title="Pedidos" footer={<Button title="Voltar ao resumo" onPress={goBack} />}>
        <EmptyState mood="happy" title="Não há pedidos à espera" message="Os novos pedidos aparecem no resumo." />
      </Screen>
    );
  }

  async function answer(status: 'approved' | 'refused') {
    setAnswering(true);
    card.current?.leave(status === 'approved' ? 'right' : 'left');
    try {
      await Promise.all([decide.mutateAsync({ id: request.id, status }), new Promise((done) => setTimeout(done, DRAWER_CLOSE.duration))]);
      setDecided((ids) => [...ids, request.id]);
    } catch (e) {
      card.current?.back();
      tray.error(e);
      void refetch();
    } finally {
      setAnswering(false);
    }
  }

  async function refuse() {
    card.current?.hold('left');
    const confirmed = await tray.ask({
      title: `Recusar o pedido de ${firstName(request.user.name)}?`,
      message: 'Continua a poder participar em limpezas e pode voltar a pedir.',
      confirmLabel: 'Recusar',
      destructive: true,
    });
    if (confirmed) await answer('refused');
    else card.current?.back();
  }

  return (
    <Screen
      title="Pedidos"
      background={palette.sun}
      elevated
      right={<Text style={[type.bodyMedium, styles.counter]}>{`Pedido ${decided.length + 1} de ${decided.length + waiting}`}</Text>}
      footer={
        <>
          <Button title="Aprovar" onPress={() => void answer('approved')} loading={answering} />
          <Button title="Recusar" variant="light" onPress={() => void refuse()} disabled={answering} />
        </>
      }
    >
      <View>
        {requests.length > 1 ? <View style={styles.behind} /> : null}
        {/* O seguinte já está por baixo; a chave mantém-no no sítio quando passa para cima. */}
        {requests
          .slice(0, 2)
          .reverse()
          .map((r) => {
            const active = r.id === request.id;
            return (
              <SwipeCard
                key={r.id}
                ref={active ? card : undefined}
                active={active}
                disabled={answering}
                left={{ label: 'Recusar', icon: 'x' }}
                right={{ label: 'Aprovar', icon: 'check' }}
                onSwipe={(side) => void (side === 'right' ? answer('approved') : refuse())}
              >
                <RequestCard request={r} />
              </SwipeCard>
            );
          })}
      </View>
      <Text style={styles.hint}>Desliza para a direita para aprovar ou para a esquerda para recusar.</Text>
    </Screen>
  );
}

function RequestCard({ request: { user, ...request } }: { request: AdminOrganizerRequest }) {
  return (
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
  hint: { ...type.small, textAlign: 'center', marginTop: 'auto', paddingTop: spacing.xxl + spacing.sm },
});
