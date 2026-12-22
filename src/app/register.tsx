import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { FormDateField, FormError, FormField, FormScroll } from '@/components/form';
import { Button } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { DEFAULT_BIRTH_DATE, MIN_AGE } from '@/lib/domain';
import { registerForm, showServerError } from '@/lib/forms';
import { colors, spacing } from '@/lib/theme';

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const createAccount = useMutation({
    mutationFn: (v: { name: string; email: string; password: string; birthDate: string }) =>
      signUp(v.name, v.email, v.password, v.birthDate),
  });
  const { control, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(registerForm),
    defaultValues: { name: '', email: '', birthDate: '', password: '', confirm: '' },
  });

  const submit = handleSubmit(async (values) => {
    try {
      await createAccount.mutateAsync(values);
    } catch (e) {
      showServerError(e, values, setError, 'Não foi possível criar a conta.');
    }
  });

  return (
    <FormScroll contentContainerStyle={styles.container}>
      <Text style={styles.intro}>
        Cria uma conta de voluntário para te inscreveres em campanhas de limpeza.
      </Text>
      <FormField control={control} name="name" label="Nome" autoComplete="name" />
      <FormField control={control} name="email" label="Email" autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <FormDateField
        control={control}
        name="birthDate"
        label="Data de nascimento"
        placeholder="Escolher data"
        hint={`É preciso ter pelo menos ${MIN_AGE} anos para participar.`}
        initialDate={DEFAULT_BIRTH_DATE}
        maximumDate={new Date()}
      />
      <FormField control={control} name="password" label="Palavra-passe" secureTextEntry autoComplete="new-password" />
      <FormField control={control} name="confirm" label="Confirmar palavra-passe" secureTextEntry />
      <FormError style={styles.error}>{formState.errors.root?.message}</FormError>
      <Button title="Criar conta" onPress={submit} loading={formState.isSubmitting} />
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.xl },
  intro: { color: colors.textSoft, fontSize: 14, lineHeight: 20, marginBottom: spacing.xl },
  error: { color: colors.danger, fontSize: 14, fontWeight: '500', marginBottom: spacing.md },
});
