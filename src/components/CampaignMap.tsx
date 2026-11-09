import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import type { MapPin } from '@/api/types';
import { colors } from '@/lib/theme';

type Props = {
  pins: MapPin[];
  selectedId: string | null;
  onSelect: (pin: MapPin) => void;
};

// Abre enquadrado em Portugal continental; o resto do mundo continua livre para explorar.
const INITIAL_REGION = { latitude: 39.6, longitude: -8.0, latitudeDelta: 6.4, longitudeDelta: 4.6 };

export default function CampaignMap({ pins, selectedId, onSelect }: Props) {
  return (
    <MapView style={StyleSheet.absoluteFill} initialRegion={INITIAL_REGION} toolbarEnabled={false}>
      {pins.map((pin) => (
        <Marker
          key={pin.beachId}
          coordinate={{ latitude: Number(pin.latitude), longitude: Number(pin.longitude) }}
          // Sem title/description: não abre a bolha nativa; os detalhes aparecem no cartão em baixo.
          pinColor={pin.beachId === selectedId ? colors.primary : colors.danger}
          onPress={() => onSelect(pin)}
        />
      ))}
    </MapView>
  );
}
