import DateTimePicker from '@react-native-community/datetimepicker';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useController, useForm, type Control } from 'react-hook-form';
import { Platform, StyleSheet, View } from 'react-native';
import { ApiError } from '@/api/client';
import { useEnroll } from '@/api/queries';
import { FormDateField, FormError, FormField } from '@/components/form';
import { goBack, Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Button, FieldLabel, fieldStyles, inputBackground } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { consumePendingRedirect, switchToLogin } from '@/lib/authRedirect';
import { ageFromBirthDate, DEFAULT_BIRTH_DATE, fullDate, MIN_AGE } from '@/lib/domain';
import { registerForm, showServerError, type RegisterValues } from '@/lib/forms';
import { colors, spacing, type } from '@/lib/theme';

const STEPS = [
  { field: 'name', title: 'Como te chamas?', subtitle: 'É o nome que o organizador vê no dia.' },
  { field: 'email', title: 'Qual é o teu email?', subtitle: 'Serve para entrares na tua conta.' },
  { field: 'birthDate', title: 'Quando nasceste?', subtitle: `Para participar é preciso ter ${MIN_AGE} anos ou mais.` },
  { field: 'password', title: 'Cria a palavra-passe', subtitle: 'Usa pelo menos 8 caracteres.' },
] as const;

const EMAIL_IN_USE = 'Já existe uma conta com este email.';

// Uma pergunta por ecrã. Com `campaign`, a inscrição faz-se logo a seguir à conta.
export default function RegisterScreen() {
  const { campaign } = useLocalSearchParams<{ campaign?: string }>();
  const { signUp, profile } = useAuth();
  const enroll = useEnroll();
  const createAccount = useMutation({ mutationFn: (v: RegisterValues) => signUp(v.name, v.email, v.password, v.birthDate) });
  const [step, setStep] = useState(0);
  const { control, handleSubmit, setError, setFocus, trigger, getValues, formState } = useForm({
    resolver: zodResolver(registerForm),
    defaultValues: { name: '', email: '', birthDate: '', password: '', confirm: '' },
  });
  const { field, title, subtitle } = STEPS[step];
  const last = step === STEPS.length - 1;
  const tooYoung = field === 'birthDate' && formState.errors.birthDate != null && (ageFromBirthDate(getValues('birthDate')) ?? MIN_AGE) < MIN_AGE;
  const emailInUse = field === 'email' && formState.errors.email?.message === EMAIL_IN_USE;

  const submit = handleSubmit(async (values) => {
    try {
      await createAccount.mutateAsync(values);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'email_in_use') {
        setStep(1);
        setError('email', { type: 'server', message: EMAIL_IN_USE });
      } else {
        showServerError(e, values, setError, 'Não foi possível criar a conta.');
      }
      return;
    }
    if (!campaign) return router.replace('/');
    consumePendingRedirect();
    try {
      await enroll.mutateAsync(campaign);
      router.replace({ pathname: '/presence', params: { campaign, mode: 'show', fresh: '1' } });
    } catch {
      router.replace({ pathname: '/campaign/[id]', params: { id: campaign, failed: '1' } });
    }
  });

  async function next() {
    if (last) return void submit();
    if (await trigger(field, { shouldFocus: true })) setStep(step + 1);
  }

  // Sem efeito enquanto a inscrição, a seguir à conta, ainda está a decorrer.
  const busy = formState.isSubmitting || (profile != null && enroll.isPending);

  return (
    <Screen
      eyebrow="Criar conta"
      title={title}
      subtitle={subtitle}
      steps={{ step: step + 1, total: STEPS.length }}
      onLeading={() => (step === 0 ? goBack() : setStep(step - 1))}
      footer={
        <>
          {tooYoung ? (
            <Button title="Voltar ao mapa" variant="secondary" onPress={() => router.replace('/')} />
          ) : (
            <Button title={last ? (campaign ? 'Criar conta e inscrever-me' : 'Criar conta') : 'Continuar'} onPress={() => void next()} loading={busy} />
          )}
          {field === 'birthDate' && Platform.OS === 'ios' ? <BirthWheel control={control} /> : null}
        </>
      }
    >
      {field === 'name' ? (
        <>
          <FormField key="name" control={control} name="name" label="Nome" autoComplete="name" textContentType="name" autoFocus returnKeyType="next" onSubmitEditing={() => void next()} submitBehavior="submit" />
          <Button title="Já tenho conta" variant="ghost" onPress={() => switchToLogin(campaign ? `/campaign/${campaign}` : undefined)} />
        </>
      ) : field === 'email' ? (
        <>
          <FormField
            key="email"
            control={control}
            name="email"
            label="Email"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            autoFocus
            returnKeyType="next"
            onSubmitEditing={() => void next()}
            submitBehavior="submit"
          />
          {emailInUse ? (
            <Button
              title="Entrar com este email"
              variant="ghost"
              onPress={() => switchToLogin(campaign ? `/campaign/${campaign}` : undefined, getValues('email').trim())}
            />
          ) : null}
        </>
      ) : field === 'birthDate' ? (
        Platform.OS === 'ios' ? (
          <BirthDisplay control={control} />
        ) : (
          <FormDateField control={control} name="birthDate" label="Data de nascimento" initialDate={DEFAULT_BIRTH_DATE} maximumDate={new Date()} />
        )
      ) : (
        <>
          <FormField key="password" control={control} name="password" label="Palavra-passe" secureTextEntry autoComplete="new-password" textContentType="newPassword" autoFocus returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => setFocus('confirm')} />
          <FormField key="confirm" control={control} name="confirm" label="Repete a palavra-passe" secureTextEntry autoComplete="new-password" textContentType="newPassword" onSubmitEditing={() => void next()} />
          <FormError>{formState.errors.root?.message}</FormError>
        </>
      )}
    </Screen>
  );
}

// No iPhone a roda de datas fica aberta em baixo, no lugar do teclado.
function BirthDisplay({ control }: { control: Control<RegisterValues> }) {
  const { field, fieldState } = useController({ control, name: 'birthDate' });
  const error = fieldState.error?.message;
  return (
    <View style={fieldStyles.field}>
      <FieldLabel>Data de nascimento</FieldLabel>
      <View style={[fieldStyles.input, { justifyContent: 'center', backgroundColor: inputBackground({ error: !!error, active: true }) }]}>
        <Text style={[type.body, !field.value && { color: colors.placeholder }]}>{field.value ? fullDate(field.value) : 'Escolhe na roda'}</Text>
      </View>
      {error ? (
        <Text style={fieldStyles.errorText} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function BirthWheel({ control }: { control: Control<RegisterValues> }) {
  const { field } = useController({ control, name: 'birthDate' });
  return (
    <DateTimePicker
      value={field.value ? parseISO(field.value) : DEFAULT_BIRTH_DATE}
      mode="date"
      display="spinner"
      locale="pt-PT"
      themeVariant="light"
      maximumDate={new Date()}
      onValueChange={(_event, date) => field.onChange(format(date, 'yyyy-MM-dd'))}
      style={styles.wheel}
    />
  );
}

const styles = StyleSheet.create({ wheel: { height: 216, width: '100%', marginTop: spacing.sm } });
