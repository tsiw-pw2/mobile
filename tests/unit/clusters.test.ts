import { clusterBeaches } from '@/lib/clusters';
import { mapBeach } from './helpers/data';

const none = new Set<string>();
const ids = (clusters: ReturnType<typeof clusterBeaches>) => clusters.map((c) => c.beaches.map((b) => b.beachId));

// Matosinhos e Leça ficam a 0,02 graus; Faro fica longe.
const matosinhos = mapBeach('matosinhos', 41.177, -8.692);
const leca = mapBeach('leca', 41.197, -8.702);
const faro = mapBeach('faro', 37.0, -7.99);
const beaches = [matosinhos, leca, faro];

const COUNTRY = 85; // pontos por grau com Portugal inteiro no ecrã
const BEACH = 6500; // ao pé de uma praia

describe('clusterBeaches', () => {
  it('com o país inteiro no ecrã, junta as praias próximas e deixa as distantes', () => {
    expect(ids(clusterBeaches(beaches, none, COUNTRY, null))).toEqual([['matosinhos', 'leca'], ['faro']]);
  });

  it('ao aproximar, separa todas', () => {
    expect(ids(clusterBeaches(beaches, none, BEACH, null))).toEqual([['matosinhos'], ['leca'], ['faro']]);
  });

  it('nunca perde nem repete praias', () => {
    const many = Array.from({ length: 200 }, (_, i) => mapBeach(`b${i}`, 37 + (i % 20) * 0.24, -9.4 + Math.floor(i / 20) * 0.2));
    for (const zoom of [20, COUNTRY, 400, BEACH]) {
      const found = ids(clusterBeaches(many, none, zoom, null)).flat();
      expect(found.sort()).toEqual(many.map((b) => b.beachId).sort());
    }
  });

  it('a praia escolhida fica sozinha, mesmo ao lado de outras', () => {
    expect(ids(clusterBeaches(beaches, none, COUNTRY, 'leca'))).toEqual([['matosinhos'], ['faro'], ['leca']]);
  });

  it('a bola fica no centro das praias e sabe quanto ocupam', () => {
    const [group] = clusterBeaches([matosinhos, leca], none, COUNTRY, null);
    expect(group.latitude).toBeCloseTo(41.187, 6);
    expect(group.longitude).toBeCloseTo(-8.697, 6);
    expect(group.latitudeSpan).toBeCloseTo(0.02, 6);
    expect(group.longitudeSpan).toBeCloseTo(0.01, 6);
  });

  it('assinala a bola se pelo menos uma das praias tiver campanha', () => {
    const [north, south] = clusterBeaches(beaches, new Set(['leca']), COUNTRY, null);
    expect(north.hasCampaigns).toBe(true);
    expect(south.hasCampaigns).toBe(false);
  });

  it('não cria bolas sem praias', () => {
    expect(clusterBeaches([], none, COUNTRY, null)).toEqual([]);
  });

  it('separa duas praias lado a lado a 60 pontos e junta-as a 50', () => {
    const pair = (px: number) => [mapBeach('a', 41, -8.7), mapBeach('b', 41, -8.7 + px / 1000)];
    expect(clusterBeaches(pair(60), none, 1000, null)).toHaveLength(2);
    expect(clusterBeaches(pair(50), none, 1000, null)).toHaveLength(1);
  });

  // No mapa (Mercator), um grau de latitude mede 1/cos(latitude) graus de longitude: a 41 graus, 1,325 vezes.
  it('separa duas praias, uma por cima da outra, quando estão a 60 pontos', () => {
    const north = 41 + 60 / 1325;
    expect(clusterBeaches([mapBeach('a', 41, -8.7), mapBeach('b', north, -8.7)], none, 1000, null)).toHaveLength(2);
  });

  // ERRO em src/lib/clusters.ts (clusterBeaches): a conta usada estica as distâncias na vertical e estas praias ficam sobrepostas.
  it('junta duas praias, uma por cima da outra, quando estão a 40 pontos', () => {
    const north = 41 + 40 / 1325;
    expect(clusterBeaches([mapBeach('a', 41, -8.7), mapBeach('b', north, -8.7)], none, 1000, null)).toHaveLength(1);
  });
});
