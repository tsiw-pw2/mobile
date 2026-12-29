import { useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import MapView, { Marker, type Region } from 'react-native-maps';
import type { MapBeach } from '@/api/types';
import { MiniAwning } from '@/components/Awning';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { clusterBeaches, type Cluster } from '@/lib/clusters';
import { PORTUGAL_REGION } from '@/lib/domain';
import { palette, shadows, type } from '@/lib/theme';

export type MapHandle = { moveTo: (latitude: number, longitude: number, delta?: number) => void };

export type CampaignMapProps = {
  ref?: Ref<MapHandle>;
  beaches: MapBeach[];
  // Praias com limpezas marcadas.
  active: Set<string>;
  enrolled: Set<string>;
  selectedId: string | null;
  showsUser: boolean;
  onSelect: (beachId: string | null) => void;
};

const BEACH_DELTA = 0.06;
const MOVE_MS = 450;
// O ponto escolhido fica acima do cartão, e não atrás dele.
const LIFT = 0.12;

const regionAround = (latitude: number, longitude: number, delta = BEACH_DELTA): Region => ({ latitude: latitude - delta * LIFT, longitude, latitudeDelta: delta, longitudeDelta: delta });

export default function CampaignMap({ ref, beaches, active, enrolled, selectedId, showsUser, onSelect }: CampaignMapProps) {
  const map = useRef<MapView>(null);
  const { width } = useWindowDimensions();
  // Ao voltar da pesquisa ou da lista, o mapa abre já na praia escolhida.
  const [initialRegion] = useState<Region>(() => {
    const beach = beaches.find((b) => b.beachId === selectedId);
    return beach ? regionAround(Number(beach.latitude), Number(beach.longitude)) : PORTUGAL_REGION;
  });
  const [region, setRegion] = useState<Region>(initialRegion);

  useImperativeHandle(ref, () => ({
    moveTo(latitude, longitude, delta = BEACH_DELTA) {
      map.current?.animateToRegion(regionAround(latitude, longitude, delta), MOVE_MS);
    },
  }));

  const clusters = useMemo(
    () => clusterBeaches(beaches, active, width / region.longitudeDelta, selectedId),
    [beaches, active, width, region.longitudeDelta, selectedId],
  );

  function open(cluster: Cluster) {
    const [first] = cluster.beaches;
    if (cluster.beaches.length === 1) return onSelect(first.beachId);
    // Praias no mesmo ponto não se separam por mais que se aproxime: escolhe-se uma.
    if (cluster.latitudeSpan < 0.0004 && cluster.longitudeSpan < 0.0004) {
      return onSelect((cluster.beaches.find((b) => active.has(b.beachId)) ?? first).beachId);
    }
    map.current?.animateToRegion(
      {
        latitude: cluster.latitude,
        longitude: cluster.longitude,
        latitudeDelta: Math.max(cluster.latitudeSpan * 1.8, 0.01),
        longitudeDelta: Math.max(cluster.longitudeSpan * 1.8, 0.01),
      },
      MOVE_MS,
    );
  }

  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      initialRegion={initialRegion}
      onRegionChangeComplete={setRegion}
      onPress={(e) => {
        // No iPhone, tocar num marcador também chega aqui.
        if (e.nativeEvent.action !== 'marker-press') onSelect(null);
      }}
      toolbarEnabled={false}
      showsCompass={false}
      showsPointsOfInterests={false}
      showsUserLocation={showsUser}
      rotateEnabled={false}
      pitchEnabled={false}
    >
      {clusters.map((cluster) => {
        const [beach] = cluster.beaches;
        const single = cluster.beaches.length === 1;
        const selected = single && beach.beachId === selectedId;
        return (
          <Marker
            key={`${beach.beachId}-${cluster.beaches.length}-${selected}`}
            coordinate={{ latitude: cluster.latitude, longitude: cluster.longitude }}
            anchor={{ x: 0.5, y: 0.5 }}
            zIndex={selected ? 2 : cluster.hasCampaigns ? 1 : 0}
            onPress={() => open(cluster)}
            accessibilityLabel={single ? beach.beachName : `${cluster.beaches.length} praias. Tocar para aproximar.`}
          >
            {single ? (
              <BeachPin name={beach.beachName} selected={selected} enrolled={enrolled.has(beach.beachId)} dimmed={!cluster.hasCampaigns} />
            ) : (
              <ClusterPin count={cluster.beaches.length} muted={!cluster.hasCampaigns} />
            )}
          </Marker>
        );
      })}
    </MapView>
  );
}

function ClusterPin({ count, muted }: { count: number; muted: boolean }) {
  const size = count >= 10 ? 70 : count >= 5 ? 58 : 46;
  return (
    <View style={[styles.cluster, { width: size, height: size, borderRadius: size / 2 }, muted && { backgroundColor: palette.neutral500 }]}>
      <Text style={[count >= 10 ? type.subheading : type.bodyMedium, { color: palette.white }]}>{count}</Text>
    </View>
  );
}

function BeachPin({ name, selected, enrolled, dimmed }: { name: string; selected: boolean; enrolled: boolean; dimmed: boolean }) {
  const size = selected ? 64 : dimmed ? 40 : 48;
  return (
    <View style={styles.pinBox}>
      <View style={[styles.pin, { width: size, height: size, borderRadius: size / 2 }, selected && styles.pinSelected]}>
        <View style={dimmed && !selected ? { opacity: 0.45 } : null}>
          <MiniAwning name={name} size={selected ? 34 : dimmed ? 20 : 26} />
        </View>
      </View>
      {enrolled ? (
        <View style={styles.check}>
          <Icon name="check" size={14} color={palette.white} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cluster: { alignItems: 'center', justifyContent: 'center', backgroundColor: palette.neutral900, borderWidth: 3, borderColor: palette.white, boxShadow: shadows.elevated },
  pinBox: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center' },
  pin: { alignItems: 'center', justifyContent: 'center', backgroundColor: palette.white, boxShadow: shadows.elevated },
  pinSelected: { borderWidth: 2, borderColor: palette.neutral900 },
  check: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.green700,
    borderWidth: 2,
    borderColor: palette.white,
  },
});
