import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePatchUser, useUser } from '@/api/queries';
import { FormError } from '@/components/form';
import { goBack, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Avatar, Button, Card, Chip, ErrorState, Field, Loading } from '@/components/ui';
import { useDone } from '@/hooks/useDone';
import { errorMessage } from '@/lib/domain';
import { colors, spacing, type } from '@/lib/theme';

// O motivo escolhido propõe a mensagem, que ainda se pode mudar.
const REASONS = [
  { label: 'Falta várias vezes', message: 'Faltaste a várias limpezas sem avisar.' },
  { label: 'Comentários ofensivos', message: 'Escreveste comentários ofensivos.' },
  { label: 'Conta falsa', message: 'Esta conta não parece ser de uma pessoa real.' },
  { label: 'Outro', message: '' },
];

export default function BlockScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: user, error, isPending, refetch } = useUser(id);
  const patch = usePatchUser();
  const { done, finish } = useDone();
  const [reason, setReason] = useState<string>();
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState<{ field?: string; root?: string }>({});

  if (!user) return <Screen title="Bloquear conta" leading="close">{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;

  async function block() {
    if (!message.trim()) return setProblem({ field: 'Escreve o motivo, para a pessoa perceber.' });
    setProblem({});
    try {
      await patch.mutateAsync({ id, body: { isBlocked: true, blockedReason: message.trim() } });
      finish('Conta bloqueada', goBack);
    } catch (e) {
      setProblem({ root: errorMessage(e) });
    }
  }

  return (
    <Screen
      title="Bloquear conta"
      subtitle="Porque bloqueias esta conta?"
      leading="close"
      form
      footer={
        <>
          <Button title="Voltar" variant="secondary" onPress={goBack} disabled={patch.isPending || !!done} />
          <Button title="Bloquear conta" variant="danger" onPress={() => void block()} loading={patch.isPending} done={done} />
        </>
      }
    >
      <Card style={styles.person}>
        <Avatar name={user.name} />
        <View style={{ flex: 1 }}>
          <Text style={type.bodyMedium}>{user.name}</Text>
          <Text style={styles.soft}>{user.email}</Text>
        </View>
      </Card>
      <View style={styles.chips}>
        {REASONS.map((r) => (
          <Chip
            key={r.label}
            label={r.label}
            selected={reason === r.label}
            onPress={() => {
              setReason(r.label);
              setMessage(r.message);
            }}
          />
        ))}
      </View>
      <Field label="Mensagem para a pessoa" value={message} onChangeText={setMessage} placeholder="O que aconteceu" multiline maxLength={255} error={problem.field} />
      <Text style={styles.soft}>Podes desbloquear quando quiseres.</Text>
      <FormError>{problem.root}</FormError>
    </Screen>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.xl },
  soft: { ...type.small, color: colors.textSoft },
});
