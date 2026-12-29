import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useChangePassword } from '@/api/queries';
import { FormError, FormField } from '@/components/form';
import { goBack, Screen } from '@/components/Screen';
import { Button } from '@/components/ui';
import { useDone } from '@/hooks/useDone';
import { passwordForm, showServerError } from '@/lib/forms';

export default function ChangePasswordScreen() {
  const changePassword = useChangePassword();
  const { done, finish } = useDone();
  const { control, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(passwordForm),
    defaultValues: { current: '', next: '', confirm: '' },
  });

  const save = handleSubmit(async (values) => {
    try {
      await changePassword.mutateAsync({ currentPassword: values.current, newPassword: values.next });
    } catch (e) {
      return showServerError(e, values, setError);
    }
    finish('Palavra-passe alterada', goBack);
  });

  return (
    <Screen title="Alterar palavra-passe" form footer={<Button title="Guardar" onPress={() => void save()} loading={formState.isSubmitting} done={done} />}>
      <FormField control={control} name="current" label="Palavra-passe atual" secureTextEntry autoComplete="current-password" />
      <FormField control={control} name="next" label="Nova palavra-passe" secureTextEntry autoComplete="new-password" placeholder="Pelo menos 8 caracteres" />
      <FormField control={control} name="confirm" label="Repete a nova palavra-passe" secureTextEntry autoComplete="new-password" placeholder="Escreve outra vez" />
      <FormError>{formState.errors.root?.message}</FormError>
    </Screen>
  );
}
