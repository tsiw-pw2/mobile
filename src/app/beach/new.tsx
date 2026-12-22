import { useCreateBeach } from '@/api/queries';
import { BeachForm } from '@/components/BeachForm';
import { goBack } from '@/components/Screen';

export default function NewBeachScreen() {
  const create = useCreateBeach();
  return (
    <BeachForm
      title="Nova praia"
      submitLabel="Criar praia"
      onSubmit={async (draft) => {
        await create.mutateAsync(draft);
        goBack();
      }}
    />
  );
}
