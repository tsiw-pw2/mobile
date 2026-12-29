import { zodResolver } from '@hookform/resolvers/zod';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useUpdateProfile, useUploadAvatar } from '@/api/queries';
import { FormDateField, FormError, FormField } from '@/components/form';
import { goBack, Screen } from '@/components/Screen';
import { useTray } from '@/components/Tray';
import { Avatar, Button } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useDone } from '@/hooks/useDone';
import { DEFAULT_BIRTH_DATE } from '@/lib/domain';
import { profileForm, showServerError } from '@/lib/forms';
import { palette, spacing } from '@/lib/theme';

export default function EditProfileScreen() {
  const { profile, setProfile } = useAuth();
  const tray = useTray();
  const updateProfile = useUpdateProfile();
  const uploadAvatar = useUploadAvatar();
  const { done, finish } = useDone();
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
      finish('Guardado', goBack);
    } catch (e) {
      showServerError(e, values, setError);
    }
  });

  // O seletor do iPhone só entrega a fotografia escolhida, por isso não precisa de autorização.
  async function changePhoto() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.4 });
      if (result.canceled) return;
      const [{ uri, mimeType }] = result.assets;
      setProfile(await uploadAvatar.mutateAsync({ uri, mimeType: mimeType ?? 'image/jpeg' }));
    } catch (e) {
      tray.error(e);
    }
  }

  if (!profile) return null;
  return (
    <Screen title="Editar perfil" form footer={<Button title="Guardar" onPress={() => void save()} loading={formState.isSubmitting} done={done} />}>
      <View style={{ alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg }}>
        <Avatar name={profile.name} url={profile.avatarUrl} size={96} color={palette.sun} />
        <Button title="Mudar fotografia" variant="ghost" onPress={() => void changePhoto()} loading={uploadAvatar.isPending} />
      </View>
      <FormField control={control} name="name" label="Nome" autoComplete="name" />
      <FormField control={control} name="email" label="Email" autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <FormField control={control} name="phone" label="Telefone" optional keyboardType="phone-pad" autoComplete="tel" placeholder="912 345 678" />
      <FormDateField control={control} name="birthDate" label="Data de nascimento" placeholder="Escolher data" clearable initialDate={DEFAULT_BIRTH_DATE} maximumDate={new Date()} />
      <FormError>{formState.errors.root?.message}</FormError>
      <Button title="Eliminar conta" variant="ghost" onPress={() => router.push('/profile/delete')} />
    </Screen>
  );
}
