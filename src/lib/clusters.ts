import type { MapBeach } from '@/api/types';

export type Cluster = {
  beaches: MapBeach[];
  latitude: number;
  longitude: number;
  latitudeSpan: number;
  longitudeSpan: number;
  hasCampaigns: boolean;
};

// Distância no ecrã a partir da qual duas praias deixam de se sobrepor.
const MIN_DISTANCE_PX = 54;

// Junta numa só bola as praias que ficariam umas por cima das outras no zoom atual.
// A praia escolhida fica sempre sozinha, para não desaparecer dentro de uma bola.
export function clusterBeaches(beaches: MapBeach[], active: Set<string>, pixelsPerDegree: number, selectedId: string | null): Cluster[] {
  const groups: { x: number; y: number; beaches: MapBeach[] }[] = [];
  const alone: MapBeach[] = [];
  for (const beach of beaches) {
    if (beach.beachId === selectedId) {
      alone.push(beach);
      continue;
    }
    const latitude = Number(beach.latitude);
    const x = Number(beach.longitude) * pixelsPerDegree;
    // Projeção do mapa (Mercator): um grau de latitude ocupa mais ecrã do que um de longitude.
    const y = Math.log(Math.tan(Math.PI / 4 + (latitude * Math.PI) / 360)) * (180 / Math.PI) * pixelsPerDegree;
    const near = groups.find((g) => Math.hypot(g.x - x, g.y - y) < MIN_DISTANCE_PX);
    if (near) near.beaches.push(beach);
    else groups.push({ x, y, beaches: [beach] });
  }
  return [...groups.map((g) => g.beaches), ...alone.map((b) => [b])].map((list) => toCluster(list, active));
}

function toCluster(beaches: MapBeach[], active: Set<string>): Cluster {
  const lats = beaches.map((b) => Number(b.latitude));
  const lngs = beaches.map((b) => Number(b.longitude));
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  return {
    beaches,
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeSpan: maxLat - minLat,
    longitudeSpan: maxLng - minLng,
    hasCampaigns: beaches.some((b) => active.has(b.beachId)),
  };
}
