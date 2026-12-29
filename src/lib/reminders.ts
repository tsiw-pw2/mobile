import { parse, subDays } from 'date-fns';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { CampaignDetails } from '@/api/types';
import { shortBeach, whatToBringLabel } from './domain';
import { readValue, writeValue } from './storage';

// Lembretes locais: são marcados neste telemóvel e funcionam sem internet e com a app fechada.

export type ReminderPrefs = { eve: boolean; changes: boolean; news: boolean };

const PREFS_KEY = 'avisos';
const ASKED_KEY = 'avisos-perguntado';
const DEFAULT_PREFS: ReminderPrefs = { eve: true, changes: true, news: false };
const EVE_HOUR = 18;

// Não há notificações no browser (só usado em desenvolvimento).
const supported = Platform.OS !== 'web';

if (supported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export const readReminderPrefs = () => readValue<ReminderPrefs>(PREFS_KEY, DEFAULT_PREFS);
export const writeReminderPrefs = (prefs: ReminderPrefs) => writeValue(PREFS_KEY, prefs);

export async function reminderPermission(): Promise<'granted' | 'denied' | 'unasked'> {
  if (!supported) return 'denied';
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  return granted ? 'granted' : canAskAgain ? 'unasked' : 'denied';
}

export async function askReminderPermission(): Promise<boolean> {
  await writeValue(ASKED_KEY, true);
  if (!supported) return false;
  // Desde o Android 13, a pergunta do sistema só aparece se já houver um canal de avisos.
  // eslint-disable-next-line import/namespace -- existe, mas o lint não o reconhece no pacote compilado.
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'Lembretes', importance: Notifications.AndroidImportance.DEFAULT });
  return (await Notifications.requestPermissionsAsync()).granted;
}

// A pergunta "Queres um aviso na véspera?" só aparece uma vez.
export async function shouldAskForReminders(): Promise<boolean> {
  if (!supported || (await readValue(ASKED_KEY, false))) return false;
  return (await reminderPermission()) === 'unasked';
}

export const skipReminders = () => writeValue(ASKED_KEY, true);

function reminderFor(c: CampaignDetails) {
  const time = c.meetingTime?.slice(0, 5);
  const date = subDays(parse(c.startDate.slice(0, 10), 'yyyy-MM-dd', new Date()), 1);
  date.setHours(EVE_HOUR, 0, 0, 0);
  const place = c.beaches[0] ? `Limpeza em ${shortBeach(c.beaches[0].name)}, ${c.meetingLocation}` : c.title;
  return { date, title: time ? `É amanhã às ${time}` : 'É amanhã, hora a definir', body: `${place}. ${whatToBringLabel(c.whatToBring)}.` };
}

let queue: Promise<void> = Promise.resolve();

// Volta a marcar todos os lembretes a partir das inscrições: assim acompanham mudanças de dia ou cancelamentos.
export function syncReminders(campaigns: CampaignDetails[]): Promise<void> {
  queue = queue.then(() => reschedule(campaigns)).catch(() => {});
  return queue;
}

async function reschedule(campaigns: CampaignDetails[]) {
  if (!supported) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!(await readReminderPrefs()).eve || (await reminderPermission()) !== 'granted') return;
  for (const c of campaigns) {
    const active = c.viewerRegistration != null && c.viewerRegistration.status !== 2 && c.editStatus !== 'cancelada';
    const { date, title, body } = reminderFor(c);
    if (!active || date <= new Date()) continue;
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data: { campaignId: c.id } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
    });
  }
}
