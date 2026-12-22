import { router } from 'expo-router';
import { useCreateBeach } from '@/api/queries';
import { BeachForm } from '@/components/BeachForm';

export default function NewBeachScreen() {
  const create = useCreateBeach();
  return (
    <BeachForm
      submitLabel="Criar praia"
      onSubmit={async (draft) => {
        await create.mutateAsync(draft);
        router.back();
      }}
    />
  );
}
