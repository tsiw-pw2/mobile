import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useChangePassword } from '@/api/queries';
import { FormError, FormField } from '@/components/form';
import { goBack, Screen } from '@/components/Screen';
import { useTray } from '@/components/Tray';
import { Button } from '@/components/ui';
import { passwordForm, showServerError } from '@/lib/forms';

export default function ChangePasswordScreen() {
  const tray = useTray();
  const changePassword = useChangePassword();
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
    await tray.success({ title: 'Palavra-passe alterada' });
    goBack();
  });

  return (
    <Screen title="Alterar palavra-passe" form footer={<Button title="Guardar" onPress={() => void save()} loading={formState.isSubmitting} />}>
      <FormField control={control} name="current" label="Palavra-passe atual" secureTextEntry autoComplete="current-password" />
      <FormField control={control} name="next" label="Nova palavra-passe" secureTextEntry autoComplete="new-password" placeholder="Pelo menos 8 caracteres" />
      <FormField control={control} name="confirm" label="Repete a nova palavra-passe" secureTextEntry autoComplete="new-password" placeholder="Escreve outra vez" />
      <FormError>{formState.errors.root?.message}</FormError>
    </Screen>
  );
}
