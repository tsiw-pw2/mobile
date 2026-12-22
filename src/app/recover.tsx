import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useConfirmPasswordReset, useRequestPasswordReset } from '@/api/queries';
import { FormError, FormField } from '@/components/form';
import { goBack, Screen } from '@/components/Screen';
import { useTray } from '@/components/Tray';
import { Button } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { recoverForm, resetForm, showServerError } from '@/lib/forms';

// Dois passos: pedir o código por email e trocá-lo por uma palavra-passe nova.
export default function RecoverScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [sentTo, setSentTo] = useState<string | null>(null);
  return sentTo ? <NewPassword email={sentTo} onBack={() => setSentTo(null)} /> : <AskCode email={params.email ?? ''} onSent={setSentTo} />;
}

function AskCode({ email, onSent }: { email: string; onSent: (email: string) => void }) {
  const request = useRequestPasswordReset();
  const { control, handleSubmit, setError, formState } = useForm({ resolver: zodResolver(recoverForm), defaultValues: { email } });
  const submit = handleSubmit(async (values) => {
    try {
      await request.mutateAsync(values.email);
      onSent(values.email);
    } catch (e) {
      showServerError(e, values, setError);
    }
  });

  return (
    <Screen
      title="Recuperar palavra-passe"
      subtitle="Enviamos-te um código para criares outra."
      footer={<Button title="Enviar código" onPress={() => void submit()} loading={formState.isSubmitting} />}
    >
      <FormField
        control={control}
        name="email"
        label="Email"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        keyboardType="email-address"
        returnKeyType="send"
        onSubmitEditing={() => void submit()}
        autoFocus={!email}
      />
      <FormError>{formState.errors.root?.message}</FormError>
    </Screen>
  );
}

function NewPassword({ email, onBack }: { email: string; onBack: () => void }) {
  const tray = useTray();
  const { signIn } = useAuth();
  const request = useRequestPasswordReset();
  const confirm = useConfirmPasswordReset();
  const { control, handleSubmit, setError, setFocus, formState } = useForm({
    resolver: zodResolver(resetForm),
    defaultValues: { code: '', password: '' },
  });

  const submit = handleSubmit(async (values) => {
    try {
      await confirm.mutateAsync({ email, code: values.code, newPassword: values.password });
    } catch (e) {
      return showServerError(e, values, setError);
    }
    try {
      await signIn(email, values.password);
    } catch (e) {
      // A palavra-passe já mudou: falta só entrar.
      tray.error(e);
      goBack();
    }
  });

  async function resend() {
    try {
      await request.mutateAsync(email);
      await tray.success({ title: 'Pedido enviado', message: 'Se passou mais de um minuto, vais receber um código novo. O anterior deixa de servir.' });
    } catch (e) {
      tray.error(e);
    }
  }

  return (
    <Screen
      eyebrow="Recuperar palavra-passe"
      title="Vê o teu email"
      subtitle={`Se ${email} tiver conta, enviámos um código de 6 algarismos. É válido durante 1 hora.`}
      onLeading={onBack}
      form
      footer={<Button title="Guardar e entrar" onPress={() => void submit()} loading={formState.isSubmitting} />}
    >
      <FormField
        control={control}
        name="code"
        label="Código"
        keyboardType="number-pad"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="6 algarismos"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => setFocus('password')}
        autoFocus
      />
      <FormField control={control} name="password" label="Nova palavra-passe" secureTextEntry autoComplete="new-password" placeholder="Pelo menos 8 caracteres" />
      <FormError>{formState.errors.root?.message}</FormError>
      <Button title="Enviar outro código" variant="ghost" onPress={() => void resend()} loading={request.isPending} />
    </Screen>
  );
}
