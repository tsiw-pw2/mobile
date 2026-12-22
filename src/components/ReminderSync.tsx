import { useEffect } from 'react';
import { useEnrollments } from '@/hooks/useEnrollments';
import { syncReminders } from '@/lib/reminders';

// Mantém os lembretes da véspera iguais às inscrições.
export function ReminderSync() {
  const { details, ready } = useEnrollments();
  const signature = JSON.stringify(details.map((c) => [c.id, c.startDate, c.meetingTime, c.meetingLocation, c.editStatus, c.viewerRegistration?.status]));
  useEffect(() => {
    if (ready) void syncReminders(details);
    // Só o que muda o lembrete é que interessa, não cada atualização dos dados.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, ready]);
  return null;
}
