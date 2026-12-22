import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import type { MapBeach, MapPin } from '@/api/types';
import { PORTUGAL_REGION } from '@/lib/domain';
import { colors, palette } from '@/lib/theme';

type Props = {
  pins: MapPin[];
  // Praias sem campanha ativa.
  beaches: MapBeach[];
  selectedId: string | null;
  onSelect: (beachId: string) => void;
};

export default function CampaignMap({ pins, beaches, selectedId, onSelect }: Props) {
  return (
    <MapView style={StyleSheet.absoluteFill} initialRegion={PORTUGAL_REGION} toolbarEnabled={false}>
      {pins.map((pin) => (
        <Marker
          key={pin.beachId}
          coordinate={{ latitude: Number(pin.latitude), longitude: Number(pin.longitude) }}
          // Sem title/description: não abre a bolha nativa; os detalhes aparecem no cartão em baixo.
          pinColor={pin.beachId === selectedId ? colors.primary : colors.danger}
          onPress={() => onSelect(pin.beachId)}
        />
      ))}
      {beaches.map((beach) => (
        <Marker
          key={beach.beachId}
          coordinate={{ latitude: Number(beach.latitude), longitude: Number(beach.longitude) }}
          pinColor={beach.beachId === selectedId ? colors.primary : palette.neutral500}
          onPress={() => onSelect(beach.beachId)}
        />
      ))}
    </MapView>
  );
}
