import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { Avatar, Badge, Button, Card } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { API_URL } from '@/lib/config';
import { ageFromBirthDate, formatDate, roleLabel, roleOf, roleTone } from '@/lib/domain';
import { colors, spacing } from '@/lib/theme';

export default function ProfileScreen() {
  const { profile, signOut } = useAuth();
  if (!profile) return null;
  const role = roleOf(profile);
  const age = ageFromBirthDate(profile.birthDate);

  function confirmSignOut() {
    Alert.alert('Terminar sessão', 'Queres sair da tua conta?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => void signOut() },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Avatar name={profile.name} size={80} />
        <Text style={styles.name}>{profile.name}</Text>
        <Text style={styles.email}>{profile.email}</Text>
        <Badge label={roleLabel(role)} tone={roleTone(role)} style={{ alignSelf: 'center' }} />
      </View>

      <Card>
        <Detail icon="call-outline" label="Telefone" value={profile.phone || '—'} />
        <Detail
          icon="gift-outline"
          label="Data de nascimento"
          value={profile.birthDate ? `${formatDate(profile.birthDate)}${age != null ? ` (${age} anos)` : ''}` : 'Por indicar'}
        />
      </Card>

      {!profile.birthDate ? (
        <Text style={styles.warning}>Indica a tua data de nascimento para te poderes inscrever em campanhas.</Text>
      ) : null}

      <View style={styles.menu}>
        <MenuItem icon="qr-code-outline" label="Presença (QR code)" onPress={() => router.push('/presence')} />
        <MenuItem icon="phone-portrait-outline" label="Toque duplo atrás" onPress={() => router.push('/presence/setup')} />
      </View>

      <View style={styles.menu}>
        <MenuItem icon="create-outline" label="Editar perfil" onPress={() => router.push('/profile/edit')} />
        <MenuItem icon="lock-closed-outline" label="Alterar palavra-passe" onPress={() => router.push('/profile/password')} />
      </View>

      <Button title="Terminar sessão" variant="danger" icon="log-out-outline" onPress={confirmSignOut} style={{ marginTop: spacing.xl }} />
      <Text style={styles.apiInfo}>API: {API_URL}</Text>
    </ScrollView>
  );
}

type IconName = ComponentProps<typeof Ionicons>['name'];

function Detail({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Ionicons name={icon} size={20} color={colors.muted} />
      <View style={{ flex: 1 }}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
    </View>
  );
}

function MenuItem({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.menuItem, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={18} color={colors.muted} />
      <Text style={styles.menuLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: 48 },
  header: { alignItems: 'center', gap: 6, marginBottom: spacing.xl },
  name: { fontSize: 22, fontWeight: '600', color: colors.text, marginTop: spacing.sm },
  email: { fontSize: 15, color: colors.textSoft, marginBottom: spacing.xs },
  detail: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  detailLabel: { fontSize: 12, color: colors.muted },
  detailValue: { fontSize: 15, color: colors.text, fontWeight: '500' },
  warning: { color: colors.warning, marginTop: spacing.md, fontSize: 14 },
  menu: {
    marginTop: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  menuLabel: { flex: 1, fontSize: 16, color: colors.text },
  apiInfo: { textAlign: 'center', color: colors.muted, fontSize: 12, marginTop: spacing.lg },
});
