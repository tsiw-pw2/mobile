import type { WasteByTypeRow } from '@/api/types';
import type { Stripe } from '@/components/Awning';
import type { IconName } from '@/lib/icons';
import { palette } from './theme';

// Ícone, cor e nome curto de cada categoria de resíduo da API.
const KINDS: Record<string, { icon: IconName; color: string; short?: string }> = {
  Plástico: { icon: 'milk', color: palette.sky },
  Vidro: { icon: 'wine', color: palette.green },
  Metal: { icon: 'cylinder', color: palette.sun },
  Beatas: { icon: 'cigarette', color: palette.coral },
  Papel: { icon: 'newspaper', color: palette.sun },
  'Redes de pesca': { icon: 'fish', color: palette.coral, short: 'Redes' },
};

const OTHER = { icon: 'package' as IconName, color: palette.sand };

export const wasteKind = (name: string) => KINDS[name] ?? OTHER;

export const formatNumber = (n: number, digits = 1) => n.toLocaleString('pt-PT', { maximumFractionDigits: digits });

const STRIPE_COLORS = [palette.sky, palette.coral, palette.green, palette.sun, palette.sand];

// Os tipos com mais peso, um por risca e sem repetir cores; o que sobra junta-se em "Resto".
export function wasteStripes(rows: WasteByTypeRow[], max = 5): Stripe[] {
  const sorted = rows.filter((r) => r.weightKg > 0).sort((a, b) => b.weightKg - a.weightKg);
  const shown = sorted.length > max ? sorted.slice(0, max - 1) : sorted;
  const rest = sorted.slice(shown.length).reduce((sum, r) => sum + r.weightKg, 0);
  const items = shown.map((r) => ({ name: r.typeName, label: KINDS[r.typeName]?.short ?? r.typeName, weight: r.weightKg }));
  if (rest > 0) items.push({ name: 'Resto', label: 'Resto', weight: rest });
  const free = new Set(STRIPE_COLORS);
  return items.map(({ name, label, weight }) => {
    const wanted = wasteKind(name).color;
    const color = free.has(wanted) ? wanted : ([...free][0] ?? palette.sand);
    free.delete(color);
    return { label, weight, color, value: formatNumber(weight, weight >= 10 ? 0 : 1) };
  });
}

// --- Comparações para a retrospetiva ---

const BOTTLE_KG = 1.5;
export const bottlesFor = (kg: number) => Math.max(1, Math.round(kg / BOTTLE_KG));

const HOURS = ['', 'uma hora', 'duas horas', 'três horas', 'quatro horas', 'cinco horas', 'seis horas', 'sete horas', 'oito horas'];
export const hoursInWords = (hours: number) => `Em ${HOURS[hours] ?? `${formatNumber(hours)} horas`}`;

const PLURALS: Record<string, string> = { Beatas: 'Foram as', 'Redes de pesca': 'Foram as', Outros: 'Foram' };
// "Foi o" + "plástico", "Foram as" + "beatas"
export const wasteSentence = (name: string) => ({
  verb: PLURALS[name] ?? 'Foi o',
  noun: name === 'Outros' ? 'outros' : name === 'Redes de pesca' ? 'redes' : name.toLowerCase(),
});

// Do mais comum ao menos comum; o que não se conhece fica antes de "Outros".
const ORDER = ['Plástico', 'Vidro', 'Metal', 'Beatas', 'Papel', 'Redes de pesca'];
export const wasteOrder = (name: string) => (name === 'Outros' ? ORDER.length + 1 : ORDER.includes(name) ? ORDER.indexOf(name) : ORDER.length);
