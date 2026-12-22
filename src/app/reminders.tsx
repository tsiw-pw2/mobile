import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { keys } from '@/api/queries';
import type { CampaignDetails } from '@/api/types';
import { Screen } from '@/components/Screen';
import { Button, EmptyState } from '@/components/ui';
import { askReminderPermission, skipReminders, syncReminders } from '@/lib/reminders';

// Aparece uma vez, depois da primeira inscrição, antes da pergunta do iPhone.
export default function RemindersPromptScreen() {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const leave = () => router.dismissTo('/');

  async function accept() {
    setBusy(true);
    if (await askReminderPermission()) {
      const known = client.getQueriesData<CampaignDetails>({ queryKey: [...keys.campaigns, 'detail'] });
      await syncReminders(known.flatMap(([key, data]) => (key.length === 3 && data ? [data] : [])));
    }
    leave();
  }

  return (
    <Screen
      title="Avisos"
      leading="none"
      footer={
        <>
          <Button title="Sim, quero avisos" onPress={() => void accept()} loading={busy} />
          <Button
            title="Agora não"
            variant="ghost"
            onPress={() => {
              void skipReminders();
              leave();
            }}
          />
        </>
      }
    >
      <EmptyState mood="happy" title="Queres um aviso na véspera?" message="Também avisamos se o local mudar ou se a limpeza for cancelada. Podes desligar no Perfil." />
    </Screen>
  );
}
