import { focusManager, onlineManager } from '@tanstack/react-query';
import { useEffect } from 'react';
import { setPendingOwner } from '@/api/pending';
import { usePendingCollections, useSendPending } from '@/api/queries';

// A rede pode estar ligada e a API não responder: enquanto houver recolhas por enviar, volta a tentar.
const RETRY_MS = 30_000;

// Envia sozinho as recolhas guardadas: ao abrir a app, ao voltar a ela e quando a ligação regressa.
export function PendingSync({ userId }: { userId: string }) {
  const { mutate } = useSendPending(userId);
  const waiting = usePendingCollections(userId).data?.some((item) => !item.error) ?? false;

  useEffect(() => {
    setPendingOwner(userId);
    const send = () => mutate(false);
    send();
    const stopOnline = onlineManager.subscribe((online) => online && send());
    const stopFocus = focusManager.subscribe((focused) => focused && send());
    return () => {
      setPendingOwner(null);
      stopOnline();
      stopFocus();
    };
  }, [userId, mutate]);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => mutate(false), RETRY_MS);
    return () => clearInterval(timer);
  }, [waiting, mutate]);

  return null;
}
