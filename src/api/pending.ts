import { errorMessage } from '@/lib/domain';
import { addPending, listPending, newId, removePending, setPendingError } from '@/lib/offlineStore';
import { ApiError } from './client';
import { createWasteCollection } from './services';
import type { PendingCollection } from './types';

// Fila de recolhas. Cada uma é guardada no telemóvel antes de ser enviada e só sai de lá quando a API
// responde. O id segue no pedido: se a resposta se perder, repetir o envio não duplica os quilos.

// Sem resposta, sessão por renovar, demasiados pedidos ou erro do servidor: vale a pena repetir mais tarde.
function isTemporary(e: unknown): boolean {
  return e instanceof ApiError && (e.status === 0 || e.status === 401 || e.status === 429 || e.status >= 500);
}

async function send(item: PendingCollection) {
  await createWasteCollection(item.campaignId, {
    clientId: item.id,
    beachId: item.beachId,
    wasteId: item.wasteId,
    unitQuantity: item.unitQuantity,
    actualWeightKg: item.actualWeightKg,
  });
  await removePending(item.id);
}

export type NewCollection = Omit<PendingCollection, 'id' | 'createdAt' | 'error'>;

// Se a API recusar os dados, o erro volta ao formulário e nada fica na fila.
export async function submitCollection(values: NewCollection): Promise<'sent' | 'pending'> {
  const item = { ...values, id: await newId(), createdAt: new Date().toISOString(), error: null };
  await addPending(item);
  try {
    await send(item);
    return 'sent';
  } catch (e) {
    if (isTemporary(e)) return 'pending';
    await removePending(item.id);
    throw e;
  }
}

// Conta com sessão aberta: as recolhas de uma conta nunca seguem com a sessão de outra.
let owner: string | null = null;

export function setPendingOwner(userId: string | null) {
  owner = userId;
}

async function sendAll(userId: string, retryFailed: boolean): Promise<number> {
  let sent = 0;
  for (const item of await listPending(userId)) {
    if (item.error && !retryFailed) continue;
    if (owner !== userId) break;
    try {
      await send(item);
      sent += 1;
    } catch (e) {
      // Sem ligação não adianta tentar as seguintes.
      if (isTemporary(e)) break;
      await setPendingError(item.id, errorMessage(e));
    }
  }
  return sent;
}

let running: { key: string; promise: Promise<number> } | null = null;

// Devolve quantas foram enviadas. Chamadas iguais ao mesmo tempo partilham o envio; as diferentes
// (outra conta, ou a repetir os recusados) seguem a seguir ao que está a decorrer.
export function sendPending(userId: string, retryFailed = false): Promise<number> {
  const key = `${userId}:${retryFailed}`;
  if (running?.key === key) return running.promise;
  const before = running?.promise.catch(() => 0) ?? Promise.resolve(0);
  const current = {
    key,
    promise: before
      .then(() => sendAll(userId, retryFailed))
      .finally(() => {
        if (running === current) running = null;
      }),
  };
  running = current;
  return current.promise;
}
