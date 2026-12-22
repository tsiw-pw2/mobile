import * as Location from 'expo-location';
import { useState } from 'react';
import { useCheckIn } from '@/api/queries';
import { useTray } from '@/components/Tray';
import { Button } from '@/components/ui';
import { useAskLocation } from '@/hooks/useAskLocation';

// Confirmar a presença sem QR: a API verifica a inscrição, a hora e a distância à praia.
export function CheckInButton({ campaignId }: { campaignId: string }) {
  const tray = useTray();
  const askLocation = useAskLocation();
  const checkIn = useCheckIn();
  const [locating, setLocating] = useState(false);

  async function confirm() {
    setLocating(true);
    try {
      if (!(await askLocation('Sem ela não sabemos se já chegaste. Podes sempre mostrar o QR a quem organiza.'))) return;
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null);
      if (!position) {
        await tray.warn({ title: 'Não te encontrámos', message: 'Confirma que a localização do telemóvel está ligada, ou mostra o QR.' });
        return;
      }
      const { latitude, longitude, accuracy } = position.coords;
      await checkIn.mutateAsync({ campaignId, latitude, longitude, accuracy: accuracy ?? 0 });
    } catch (e) {
      tray.error(e);
    } finally {
      setLocating(false);
    }
  }

  return <Button title="Já estou na praia" variant="secondary" onPress={() => void confirm()} loading={locating} />;
}
