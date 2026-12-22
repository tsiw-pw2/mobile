import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { usePatchUser, useUser, useUsers } from '@/api/queries';
import type { Role, UserDetails } from '@/api/types';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Avatar, AwningCard, Button, Card, Chip, ErrorState, Loading, Notice, Row, SectionTitle } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { dayMonth, firstName } from '@/lib/domain';
import { palette, spacing, type } from '@/lib/theme';

const ROLES: { key: Role; label: string; title: (name: string) => string; text: string }[] = [
  { key: 'volunteer', label: 'Voluntário', title: (n) => `${n} deixa de organizar?`, text: 'Continua a poder participar em limpezas.' },
  { key: 'organizer', label: 'Organizador', title: (n) => `${n} passa a organizar?`, text: 'Vai poder criar limpezas e praias.' },
  { key: 'admin', label: 'Admin.', title: (n) => `${n} passa a administrar?`, text: 'Vai poder gerir todas as limpezas, praias e pessoas.' },
];

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: user, error, isPending, refetch } = useUser(id);
  if (!user) return <Screen title="Perfil da pessoa">{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;
  return <Person user={user} />;
}

function Person({ user }: { user: UserDetails }) {
  const tray = useTray();
  const patch = usePatchUser();
  const mine = useAuth().profile?.id === user.id;
  const onlyAdmin = useUsers({ group: 'admin' }).data?.total === 1 && user.role === 'admin';
  const { metrics } = user;
  const name = firstName(user.name);

  function changeRole(role: Role) {
    const option = ROLES.find((r) => r.key === role);
    if (!option || role === user.role) return;
    void tray.ask({
      title: option.title(name),
      message: `${option.text} Tem de voltar a entrar na conta.`,
      confirmLabel: 'Mudar cargo',
      cancelLabel: 'Cancelar',
      run: async () => {
        await patch.mutateAsync({ id: user.id, body: { role } });
        return { title: 'Cargo mudado' };
      },
    });
  }

  async function unblock() {
    try {
      await patch.mutateAsync({ id: user.id, body: { isBlocked: false } });
    } catch (e) {
      tray.error(e);
    }
  }

  return (
    <Screen
      title="Perfil da pessoa"
      contentStyle={{ gap: spacing.md }}
      footer={
        mine ? null : user.isBlocked ? (
          <Button title="Desbloquear conta" onPress={() => void unblock()} loading={patch.isPending} />
        ) : (
          <Button title="Bloquear conta" variant="danger" onPress={() => router.push(`/people/${user.id}/block`)} />
        )
      }
    >
      <AwningCard color={palette.sky}>
        <View style={{ padding: 20, gap: 20 }}>
          <View style={styles.person}>
            <Avatar name={user.name} size={64} color={palette.sun} />
            <View style={{ flex: 1 }}>
              <Text style={type.heading}>{user.name}</Text>
              <Text style={type.small} numberOfLines={1}>
                {user.email}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row' }}>
            <Figure value={metrics.attendedCount} label={metrics.attendedCount === 1 ? 'limpeza' : 'limpezas'} />
            <Figure value={metrics.attendedBeachesCount} label={metrics.attendedBeachesCount === 1 ? 'praia' : 'praias'} />
            <Figure value={metrics.missedCount} label={metrics.missedCount === 1 ? 'falta' : 'faltas'} />
          </View>
        </View>
      </AwningCard>

      {user.isBlocked ? (
        <Notice icon="triangle-alert" tone="coral" title={user.blockedAt ? `Bloqueada a ${dayMonth(user.blockedAt)}` : 'Conta bloqueada'}>
          {user.blockedReason ?? 'Sem motivo registado.'}
        </Notice>
      ) : null}
      {onlyAdmin ? (
        <Notice icon="triangle-alert" tone="coral" title="És a única pessoa a administrar">
          Escolhe outra antes de mudares de cargo.
        </Notice>
      ) : mine ? (
        <Notice tone="neutral">Só outra pessoa que administre pode mudar o teu cargo.</Notice>
      ) : null}

      <View>
        <SectionTitle>Cargo</SectionTitle>
        <View style={styles.chips}>
          {ROLES.map((r) => (
            <Chip key={r.key} label={r.label} selected={user.role === r.key} disabled={mine} onPress={() => changeRole(r.key)} />
          ))}
        </View>
      </View>

      <Card style={{ paddingVertical: spacing.sm }}>
        <Row icon="waves" color={palette.sky} title="Limpezas em que esteve" onPress={() => router.push({ pathname: '/people/[id]/campaigns', params: { id: user.id, kind: 'attended' } })} />
        <Row icon="flag" color={palette.green} title="Limpezas que organizou" onPress={() => router.push({ pathname: '/people/[id]/campaigns', params: { id: user.id, kind: 'organized' } })} />
      </Card>
    </Screen>
  );
}

function Figure({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={type.label}>{value}</Text>
      <Text style={type.small}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
