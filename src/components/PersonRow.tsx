import { StyleSheet, View } from 'react-native';
import { usePatchRegistration } from '@/api/queries';
import type { Registration } from '@/api/types';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Avatar, Button, Card, IconButton } from '@/components/ui';
import { colors, palette, spacing, type } from '@/lib/theme';

export const CANCELLED = 2;

// Uma pessoa inscrita, com a ação que faz sentido agora: confirmar a inscrição, marcar ou anular a presença.
export function PersonRow({ campaignId, registration: r, manage }: { campaignId: string; registration: Registration; manage?: boolean }) {
  const tray = useTray();
  const patch = usePatchRegistration();
  const name = r.user?.name ?? 'Voluntário';
  const present = r.attendance === true;

  async function change(body: { status?: number; attendance?: boolean }) {
    try {
      await patch.mutateAsync({ campaignId, registrationId: r.id, body });
    } catch (e) {
      tray.error(e);
    }
  }

  function refuse() {
    void tray.ask({
      title: `Retirar ${name}?`,
      message: 'A inscrição fica cancelada e a vaga volta a ficar livre.',
      confirmLabel: 'Retirar',
      destructive: true,
      run: () => patch.mutateAsync({ campaignId, registrationId: r.id, body: { status: CANCELLED } }).then(() => ({ title: 'Inscrição retirada' })),
    });
  }

  const status = r.status === 0 ? 'À espera da tua confirmação' : r.status === CANCELLED ? 'Inscrição cancelada' : present ? 'Presente' : 'Por chegar';
  return (
    <Card style={styles.row}>
      <Avatar name={name} />
      <View style={{ flex: 1 }}>
        <Text style={type.bodyMedium} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.soft} numberOfLines={1}>
          {manage && r.status === 1 && r.user ? (r.user.phone ?? r.user.email) : status}
        </Text>
      </View>
      {r.status !== 1 ? (
        <Button title={r.status === 0 ? 'Confirmar' : 'Repor'} variant="light" small onPress={() => void change({ status: 1 })} loading={patch.isPending} />
      ) : (
        <Button
          title={present ? 'Presente' : 'Marcar'}
          icon={present ? 'check' : undefined}
          variant="light"
          small
          style={present ? { backgroundColor: palette.green100 } : undefined}
          onPress={() => void change({ attendance: !present })}
          loading={patch.isPending}
        />
      )}
      {manage && r.status !== CANCELLED && !present ? <IconButton icon="x" label={`Retirar ${name}`} onPress={refuse} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  soft: { ...type.small, color: colors.textSoft },
});
