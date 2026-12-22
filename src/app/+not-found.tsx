import { router } from 'expo-router';
import { Screen } from '@/components/Screen';
import { EmptyState } from '@/components/ui';

// Ligação antiga ou errada para a app.
export default function NotFoundScreen() {
  return (
    <Screen title="Página não encontrada">
      <EmptyState title="Esta página não existe" message="A ligação pode estar errada ou ser antiga." action={{ title: 'Voltar ao mapa', onPress: () => router.replace('/') }} />
    </Screen>
  );
}
