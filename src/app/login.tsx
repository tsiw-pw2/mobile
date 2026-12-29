import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useForm } from 'react-hook-form';
import { FormError, FormField } from '@/components/form';
import { Screen } from '@/components/Screen';
import { Button } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { switchToRegister } from '@/lib/authRedirect';
import { loginForm, showServerError } from '@/lib/forms';

export default function LoginScreen() {
  const { email = '' } = useLocalSearchParams<{ email?: string }>();
  const { signIn } = useAuth();
  const login = useMutation({ mutationFn: (v: { email: string; password: string }) => signIn(v.email, v.password) });
  const { control, handleSubmit, setError, setFocus, getValues, formState } = useForm({
    resolver: zodResolver(loginForm),
    defaultValues: { email, password: '' },
  });

  const submit = handleSubmit(async (values) => {
    try {
      await login.mutateAsync(values);
    } catch (e) {
      showServerError(e, values, setError);
    }
  });

  return (
    <Screen title="Entrar" subtitle="Olá outra vez. Entra com o teu email e a tua palavra-passe." footer={<Button title="Entrar" onPress={() => void submit()} loading={formState.isSubmitting} />}>
      <FormField
        control={control}
        name="email"
        label="Email"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        keyboardType="email-address"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => setFocus('password')}
        autoFocus={!email}
      />
      <FormField control={control} name="password" label="Palavra-passe" secureTextEntry autoComplete="password" returnKeyType="go" onSubmitEditing={() => void submit()} autoFocus={!!email} />
      <FormError>{formState.errors.root?.message}</FormError>
      <Button title="Esqueci-me da palavra-passe" variant="ghost" onPress={() => router.push({ pathname: '/recover', params: { email: getValues('email').trim() } })} />
      <Button title="Criar conta" variant="ghost" onPress={switchToRegister} />
    </Screen>
  );
}
