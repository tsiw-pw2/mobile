import * as Linking from 'expo-linking';
import type { CampaignListItem } from '@/api/types';

// --- Conteúdo do QR de presença ---
// Prefixo próprio para o leitor ignorar QR codes que não sejam da Mariva.

const PREFIX = 'mariva:presenca:';

export type PresencePayload = {
  c: string; // id da campanha
  r: string; // id da inscrição
  n: string; // nome do voluntário
  t: string; // título da campanha
};

export function encodePresence(p: PresencePayload): string {
  return PREFIX + JSON.stringify({ v: 1, ...p });
}

export function decodePresence(data: string): PresencePayload | null {
  if (!data.startsWith(PREFIX)) return null;
  try {
    const p = JSON.parse(data.slice(PREFIX.length));
    if (typeof p?.c !== 'string' || typeof p?.r !== 'string') return null;
    return { c: p.c, r: p.r, n: String(p.n ?? ''), t: String(p.t ?? '') };
  } catch {
    return null;
  }
}

// --- Link direto para o ecrã de presença ---
// Expo Go: exp://<ip>:<porta>/--/presence · build: mariva://presence
// É este link que o atalho do toque duplo atrás abre.

export function presenceLink(): string {
  return Linking.createURL('presence');
}

// --- Campanha mais relevante para mostrar o QR ---
// A lista da API devolve datas em DD/MM/AAAA e o detalhe em AAAA-MM-DD: normalizamos para AAAA-MM-DD.

export function toIsoDay(value: string): string {
  const br = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(value);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  return value.slice(0, 10);
}

// Ordem: a decorrer (por estado ou por data) › próximas (mais cedo primeiro) › passadas (mais recente primeiro).
// Só as canceladas ficam de fora, para o voluntário ter sempre o QR das suas inscrições ativas.
export function sortForPresence(items: CampaignListItem[], today = new Date().toISOString().slice(0, 10)) {
  const rank = (c: CampaignListItem) => {
    const start = toIsoDay(c.startDate);
    const end = toIsoDay(c.endDate);
    if (c.statusKey === 'em_progresso' || (start <= today && end >= today)) return 0;
    if (start > today) return 1;
    return 2;
  };
  return items
    .filter((c) => c.statusKey !== 'cancelada')
    .map((c) => ({ c, r: rank(c), start: toIsoDay(c.startDate) }))
    .sort((a, b) => a.r - b.r || (a.r === 2 ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start)))
    .map((x) => x.c);
}
