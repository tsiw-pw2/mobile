import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import { StyleSheet } from 'react-native';
import { useUpdateProfile } from '@/api/queries';
import { FormDateField, FormError, FormField, FormScroll } from '@/components/form';
import { Button } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { DEFAULT_BIRTH_DATE } from '@/lib/domain';
import { profileForm, showServerError } from '@/lib/forms';
import { colors, spacing } from '@/lib/theme';

export default function EditProfileScreen() {
  const { profile, setProfile } = useAuth();
  const updateProfile = useUpdateProfile();
  const { control, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(profileForm),
    defaultValues: {
      name: profile?.name ?? '',
      email: profile?.email ?? '',
      phone: profile?.phone ?? '',
      birthDate: profile?.birthDate ?? '',
    },
  });

  const save = handleSubmit(async (values) => {
    try {
      setProfile(await updateProfile.mutateAsync(values));
      router.back();
    } catch (e) {
      showServerError(e, values, setError);
    }
  });

  return (
    <FormScroll contentContainerStyle={styles.container}>
      <FormField control={control} name="name" label="Nome" autoComplete="name" />
      <FormField control={control} name="email" label="Email" autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <FormField control={control} name="phone" label="Telefone" keyboardType="phone-pad" autoComplete="tel" placeholder="912345678" />
      <FormDateField
        control={control}
        name="birthDate"
        label="Data de nascimento"
        placeholder="Escolher data"
        clearable
        initialDate={DEFAULT_BIRTH_DATE}
        maximumDate={new Date()}
      />
      <FormError style={styles.error}>{formState.errors.root?.message}</FormError>
      <Button title="Guardar" icon="checkmark" onPress={save} loading={formState.isSubmitting} />
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.xl },
  error: { color: colors.danger, marginBottom: spacing.md, textAlign: 'center' },
});
