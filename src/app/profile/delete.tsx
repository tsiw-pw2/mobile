import { useState } from 'react';
import { ApiError } from '@/api/client';
import { useDeleteAccount } from '@/api/queries';
import { goBack, Screen } from '@/components/Screen';
import { FormError } from '@/components/form';
import { Button, Field } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { DONE_MS, useDone } from '@/hooks/useDone';
import { errorMessage } from '@/lib/domain';

const REASONS: Record<string, string> = {
  has_open_campaigns: 'Tens limpezas por acontecer. Cancela-as ou termina-as antes de eliminares a conta.',
  last_admin: 'És a única pessoa a administrar a Mariva. Escolhe outra antes de eliminares a conta.',
};

export default function DeleteAccountScreen() {
  const { signOut } = useAuth();
  const remove = useDeleteAccount();
  const { done, finish } = useDone();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<{ field?: string; root?: string }>({});

  async function submit() {
    if (!password) return setError({ field: 'Escreve a tua palavra-passe.' });
    setError({});
    try {
      await remove.mutateAsync(password);
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) setError({ field: 'A palavra-passe não está certa.' });
      else setError({ root: (e instanceof ApiError && e.code && REASONS[e.code]) || errorMessage(e) });
      return;
    }
    finish('Conta eliminada', () => {});
    // A sessão termina sempre, mesmo que a pessoa saia desta página entretanto.
    setTimeout(() => void signOut(), DONE_MS);
  }

  return (
    <Screen
      title="Eliminar a tua conta?"
      subtitle="Apagamos os teus dados pessoais e libertamos as tuas vagas. Os quilos ficam nas campanhas, sem o teu nome. Não se pode desfazer."
      footer={
        <>
          <Button title="Manter conta" onPress={goBack} disabled={remove.isPending || !!done} />
          <Button title="Eliminar conta" variant="danger" onPress={() => void submit()} loading={remove.isPending} done={done} />
        </>
      }
    >
      <Field label="Palavra-passe" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" error={error.field} />
      <FormError>{error.root}</FormError>
    </Screen>
  );
}
