import { router, useLocalSearchParams } from 'expo-router';
import { useBeach, useDeleteBeach, useUpdateBeach } from '@/api/queries';
import { BeachForm } from '@/components/BeachForm';
import { useTray } from '@/components/Tray';
import { Button, ErrorState, Loading } from '@/components/ui';
import { spacing } from '@/lib/theme';

export default function EditBeachScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tray = useTray();
  const { data: beach, error, isPending, refetch } = useBeach(id);
  const update = useUpdateBeach();
  const remove = useDeleteBeach();

  if (isPending) return <Loading />;
  if (!beach) return <ErrorState error={error} onRetry={() => void refetch()} />;

  async function handleDelete() {
    const deleted = await tray.ask({
      title: 'Eliminar praia?',
      message: 'Deixa de aparecer na lista e no mapa. Só podes eliminar praias que não estejam em campanhas. Esta ação não pode ser desfeita.',
      icon: 'trash-outline',
      confirmLabel: 'Eliminar',
      destructive: true,
      run: async () => {
        await remove.mutateAsync(id);
        return { title: 'Praia eliminada' };
      },
    });
    if (deleted) router.back();
  }

  return (
    <BeachForm
      beach={beach}
      submitLabel="Guardar"
      onSubmit={async (draft) => {
        await update.mutateAsync({ id, draft });
        router.back();
      }}
    >
      <Button title="Eliminar praia" variant="danger" icon="trash-outline" onPress={() => void handleDelete()} style={{ marginTop: spacing.md }} />
    </BeachForm>
  );
}
