import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useMyImpact, useMyOrganizerRequest, usePendingCollections } from '@/api/queries';
import { Screen } from '@/components/Screen';
import { useTabBarSpace } from '@/components/TabBar';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Avatar, AwningCard, Card, Notice, OfflineNotice, Row } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { canManage, formatKg, fullDate, roleLabel, roleOf } from '@/lib/domain';
import { palette, spacing, type } from '@/lib/theme';

export default function ProfileScreen() {
  const { profile, signOut } = useAuth();
  const tray = useTray();
  const tabBar = useTabBarSpace();
  const impact = useMyImpact().data;
  const pending = usePendingCollections(profile?.id ?? '').data?.length ?? 0;
  const manages = canManage(profile);
  const request = useMyOrganizerRequest({ enabled: profile != null && !manages }).data;
  if (!profile) return null;

  function confirmSignOut() {
    void tray.ask({
      title: 'Terminar sessão?',
      message:
        pending > 0
          ? 'Tens pesos por enviar. Ficam neste telemóvel e só seguem quando voltares a entrar com esta conta.'
          : 'Vais precisar do email e da palavra-passe para voltares a entrar.',
      confirmLabel: 'Terminar sessão',
      cancelLabel: 'Ficar',
      run: signOut,
    });
  }

  return (
    <Screen title="Perfil" leading="none" bottomSpace={tabBar} contentStyle={{ gap: spacing.md }}>
      <OfflineNotice />
      <AwningCard color={palette.sky}>
        <View style={styles.profile}>
          <View style={styles.person}>
            <Avatar name={profile.name} url={profile.avatarUrl} size={64} color={palette.sun} />
            <View style={{ flex: 1 }}>
              <Text style={type.heading} numberOfLines={2}>
                {profile.name}
              </Text>
              <Text style={type.body}>
                {!manages && profile.createdAt ? `Voluntário desde ${profile.createdAt.slice(0, 4)}` : roleLabel(roleOf(profile))}
              </Text>
            </View>
          </View>
          <View style={styles.stats}>
            <Stat value={impact ? String(impact.campaignsCount) : '–'} label={impact?.campaignsCount === 1 ? 'limpeza' : 'limpezas'} />
            <Stat value={impact ? String(impact.beachesCount) : '–'} label={impact?.beachesCount === 1 ? 'praia' : 'praias'} />
            <Stat value={impact ? formatKg(impact.totalImpactWeightKg) : '–'} label="em grupo" />
          </View>
        </View>
      </AwningCard>

      {!profile.birthDate ? (
        <Notice icon="calendar" tone="sun" title="Falta a data de nascimento" onPress={() => router.push('/profile/edit')}>
          Precisas dela para te inscreveres em limpezas.
        </Notice>
      ) : null}

      <Card style={styles.menu}>
        <Row icon="mail" title={profile.email} detail="Email" />
        <Row icon="phone" title={profile.phone || 'Por preencher'} detail="Telefone" />
        <Row icon="calendar" title={profile.birthDate ? fullDate(profile.birthDate) : 'Por preencher'} detail="Data de nascimento" />
      </Card>

      <Card style={styles.menu}>
        <Row icon="pencil" color={palette.sky} title="Editar perfil" detail="Nome, fotografia e telefone" onPress={() => router.push('/profile/edit')} />
        <Row icon="lock" color={palette.sun} title="Alterar palavra-passe" onPress={() => router.push('/profile/password')} />
        <Row icon="bell" color={palette.coral} title="Avisos" detail="Na véspera e se algo mudar" onPress={() => router.push('/profile/reminders')} />
        {manages ? (
          <Row icon="flag" color={palette.green} title="Grupo ou entidade" detail={profile.entityName ?? 'O nome que aparece nas limpezas'} onPress={() => router.push('/profile/entity')} />
        ) : (
          <Row
            icon="flag"
            color={palette.green}
            title="Quero organizar limpezas"
            detail={request?.status === 'pending' ? 'O teu pedido está a ser visto' : null}
            onPress={() => router.push('/profile/organize')}
          />
        )}
      </Card>

      <Card style={styles.menu}>
        <Row icon="qr-code" title="Os meus bilhetes" onPress={() => router.push({ pathname: '/presence', params: { mode: 'show' } })} />
        {manages ? (
          <>
            <Row icon="chart-column" title="O meu impacto" onPress={() => router.push('/profile/impact')} />
            <Row icon="waves" title="Números da Mariva" onPress={() => router.push('/numbers')} />
          </>
        ) : null}
        {manages || pending > 0 ? (
          <Row icon="cloud-upload" title="Pesos por enviar" detail={pending > 0 ? `${pending} neste telemóvel` : null} onPress={() => router.push('/profile/pending')} />
        ) : null}
      </Card>

      <Card style={styles.menu}>
        <Row icon="log-out" color={palette.white} title="Terminar sessão" onPress={confirmSignOut} />
      </Card>
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={type.label}>{value}</Text>
      <Text style={type.small}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  profile: { padding: 20, gap: 20 },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  stats: { flexDirection: 'row', gap: spacing.sm },
  menu: { paddingVertical: spacing.sm },
});
