import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useUpdateProfile } from '@/api/queries';
import { FormError, FormField } from '@/components/form';
import { goBack, Screen } from '@/components/Screen';
import { Button } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useDone } from '@/hooks/useDone';
import { entityForm, showServerError } from '@/lib/forms';

export default function EntityScreen() {
  const { profile, setProfile } = useAuth();
  const update = useUpdateProfile();
  const { done, finish } = useDone();
  const { control, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(entityForm),
    defaultValues: {
      entityName: profile?.entityName ?? '',
      entityMunicipality: profile?.entityMunicipality ?? '',
      entityEmail: profile?.entityEmail ?? '',
    },
  });

  const save = handleSubmit(async (values) => {
    try {
      setProfile(await update.mutateAsync(values));
      finish('Guardado', goBack);
    } catch (e) {
      showServerError(e, values, setError);
    }
  });

  return (
    <Screen
      title="Grupo ou entidade"
      subtitle="Aparece nas tuas limpezas em vez do teu nome."
      form
      footer={<Button title="Guardar" onPress={() => void save()} loading={formState.isSubmitting} done={done} />}
    >
      <FormField control={control} name="entityName" label="Nome" optional placeholder="Grupo Onda Nova" />
      <FormField control={control} name="entityMunicipality" label="Concelho" optional placeholder="Onde costumam limpar" />
      <FormField control={control} name="entityEmail" label="Email de contacto" optional autoCapitalize="none" keyboardType="email-address" placeholder="Aparece nas tuas limpezas" />
      <FormError>{formState.errors.root?.message}</FormError>
    </Screen>
  );
}
