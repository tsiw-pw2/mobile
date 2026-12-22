import { dehydrate, hydrate, type Query } from '@tanstack/react-query';
import { readSnapshot, writeSnapshot } from '@/lib/offlineStore';
import { keys, preparePresence } from './queries';
import { queryClient } from './queryClient';

// Cópia local do que é preciso para registar recolhas depois de abrir a app sem rede: o perfil,
// as campanhas já abertas, as inscrições e o catálogo de resíduos. As inscrições servem para mostrar
// o QR de presença na praia sem rede. Apagada ao terminar a sessão.

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const SAVE_DELAY_MS = 1000;

const detailKey = keys.campaign('');

// Sem isto, o que não está no ecrã sai da memória ao fim de 5 minutos e deixava de ser guardado.
for (const queryKey of [keys.profile, keys.wasteItems, keys.participating, detailKey.slice(0, 2)]) {
  queryClient.setQueryDefaults(queryKey, { gcTime: Infinity });
}

function shouldKeep({ queryKey, state }: Query): boolean {
  if (state.data === undefined || Date.now() - state.dataUpdatedAt > MAX_AGE_MS) return false;
  if (queryKey[0] === keys.profile[0] || queryKey[0] === keys.wasteItems[0]) return true;
  if (queryKey[0] === keys.participating[0] && queryKey[1] === keys.participating[1]) return true;
  return queryKey[0] === detailKey[0] && queryKey[1] === detailKey[1] && queryKey.length === detailKey.length;
}

let enabled = false;
let timer: ReturnType<typeof setTimeout> | null = null;

function scheduleSave() {
  if (!enabled || timer) return;
  timer = setTimeout(() => {
    timer = null;
    const state = dehydrate(queryClient, { shouldDehydrateQuery: shouldKeep, shouldDehydrateMutation: () => false });
    // Sem a cópia, a app funciona na mesma; só não abre sem rede.
    writeSnapshot(JSON.stringify(state)).catch(() => {});
  }, SAVE_DELAY_MS);
}

queryClient.getQueryCache().subscribe((event) => {
  if (event.type === 'updated' && event.action.type === 'success' && shouldKeep(event.query)) scheduleSave();
});

export async function restoreSnapshot(): Promise<void> {
  try {
    const data = await readSnapshot();
    if (data) hydrate(queryClient, JSON.parse(data));
  } catch {
    // Cópia ilegível: segue-se sem ela.
  }
}

export function startSnapshot() {
  enabled = true;
  scheduleSave();
  void preparePresence(queryClient);
}

export async function forgetSnapshot(): Promise<void> {
  enabled = false;
  if (timer) clearTimeout(timer);
  timer = null;
  await writeSnapshot(null).catch(() => {});
}
