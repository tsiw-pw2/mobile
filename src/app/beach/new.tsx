import { useCreateBeach } from '@/api/queries';
import { BeachForm } from '@/components/BeachForm';

export default function NewBeachScreen() {
  const create = useCreateBeach();
  return (
    <BeachForm
      title="Nova praia"
      submitLabel="Criar praia"
      doneLabel="Praia criada"
      onSubmit={async (draft) => {
        await create.mutateAsync(draft);
      }}
    />
  );
}
