// react-native-maps não suporta web: aí escrevem-se as coordenadas.
export function LocationPicker(_props: {
  latitude: number;
  longitude: number;
  onPick: (point: { latitude: number; longitude: number }) => void;
}) {
  return null;
}
