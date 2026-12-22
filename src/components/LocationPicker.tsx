import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Text } from '@/components/Text';
import { PORTUGAL_REGION } from '@/lib/domain';
import { colors, palette, radius, spacing, type } from '@/lib/theme';

type Props = {
  latitude: number;
  longitude: number;
  onPick: (point: { latitude: number; longitude: number }) => void;
};

// Mapa para marcar a praia com um toque, em vez de escrever as coordenadas.
export function LocationPicker({ latitude, longitude, onPick }: Props) {
  const valid = Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
  return (
    <View style={styles.wrap}>
      <Text style={styles.hint}>Toca no mapa para marcar a praia.</Text>
      <MapView
        style={styles.map}
        initialRegion={valid ? { latitude, longitude, latitudeDelta: 0.05, longitudeDelta: 0.05 } : PORTUGAL_REGION}
        toolbarEnabled={false}
        onPress={(e) => onPick(e.nativeEvent.coordinate)}
      >
        {valid ? (
          <Marker
            coordinate={{ latitude, longitude }}
            pinColor={palette.coral}
            draggable
            onDragEnd={(e) => onPick(e.nativeEvent.coordinate)}
          />
        ) : null}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  hint: { ...type.small, color: colors.textSoft, marginBottom: spacing.sm },
  map: { height: 260, borderRadius: radius.lg, overflow: 'hidden' },
});
