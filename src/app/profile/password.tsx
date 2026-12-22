import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import { StyleSheet } from 'react-native';
import { useChangePassword } from '@/api/queries';
import { FormError, FormField, FormScroll } from '@/components/form';
import { useTray } from '@/components/Tray';
import { Button } from '@/components/ui';
import { passwordForm, showServerError } from '@/lib/forms';
import { colors, spacing } from '@/lib/theme';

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
    router.back();
  });

  return (
    <FormScroll contentContainerStyle={styles.container}>
      <FormField control={control} name="current" label="Palavra-passe atual" secureTextEntry autoComplete="current-password" />
      <FormField control={control} name="next" label="Nova palavra-passe" secureTextEntry autoComplete="new-password" hint="Mínimo de 8 caracteres." />
      <FormField control={control} name="confirm" label="Confirmar nova palavra-passe" secureTextEntry />
      <FormError style={styles.error}>{formState.errors.root?.message}</FormError>
      <Button title="Alterar palavra-passe" onPress={save} loading={formState.isSubmitting} />
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.xl },
  error: { color: colors.danger, marginBottom: spacing.md, textAlign: 'center' },
});
