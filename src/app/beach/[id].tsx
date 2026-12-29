import { useLocalSearchParams } from 'expo-router';
import { useBeach, useDeleteBeach, useUpdateBeach } from '@/api/queries';
import { BeachForm } from '@/components/BeachForm';
import { goBack, Screen } from '@/components/Screen';
import { useTray } from '@/components/Tray';
import { Button, ErrorState, Loading } from '@/components/ui';

export default function EditBeachScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tray = useTray();
  const { data: beach, error, isPending, refetch } = useBeach(id);
  const update = useUpdateBeach();
  const remove = useDeleteBeach();

  if (!beach) return <Screen title="Editar praia">{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;

  async function handleDelete() {
    const deleted = await tray.ask({
      title: 'Eliminar a praia?',
      message: 'Deixa de aparecer no mapa. Só dá para eliminar praias sem campanhas. Não se pode desfazer.',
      confirmLabel: 'Eliminar',
      destructive: true,
      run: async () => {
        await remove.mutateAsync(id);
        return { title: 'Praia eliminada' };
      },
    });
    if (deleted) goBack();
  }

  return (
    <BeachForm
      title="Editar praia"
      beach={beach}
      submitLabel="Guardar"
      doneLabel="Guardado"
      onSubmit={async (draft) => {
        await update.mutateAsync({ id, draft });
      }}
    >
      {(busy) => <Button title="Eliminar praia" variant="danger" onPress={() => void handleDelete()} disabled={busy} />}
    </BeachForm>
  );
}
