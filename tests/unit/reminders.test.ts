import * as Notifications from 'expo-notifications';
import type { CampaignDetails } from '@/api/types';
import * as reminders from '@/lib/reminders';
import { campaign } from './helpers/data';
import { freezeTime, useTimeZone } from './helpers/time';

const mockStorage = new Map<string, string>();

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => mockStorage.get(key) ?? null,
    setItem: async (key: string, value: string) => void mockStorage.set(key, value),
  },
}));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  cancelAllScheduledNotificationsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

const mocked = jest.mocked(Notifications);
const permission = (granted: boolean, canAskAgain = true) =>
  mocked.getPermissionsAsync.mockResolvedValue({ granted, canAskAgain } as Notifications.NotificationPermissionsStatus);

// Os lembretes que ficam marcados depois de sincronizar.
async function scheduled(...campaigns: CampaignDetails[]) {
  mocked.scheduleNotificationAsync.mockClear();
  await reminders.syncReminders(campaigns);
  return mocked.scheduleNotificationAsync.mock.calls.map(([{ content, trigger }]) => ({
    title: content.title,
    body: content.body,
    data: content.data,
    date: (trigger as { date: Date }).date,
  }));
}

beforeEach(() => {
  mockStorage.clear();
  permission(true);
  mocked.cancelAllScheduledNotificationsAsync.mockReset().mockResolvedValue();
  freezeTime(new Date(2027, 1, 1, 12));
});
afterEach(() => jest.useRealTimers());

describe('lembrete na véspera', () => {
  it('fica marcado para as 18h do dia anterior, com a hora, o local e o que levar', async () => {
    expect(await scheduled(campaign())).toEqual([
      {
        title: 'É amanhã às 09:30',
        body: 'Limpeza em Matosinhos, Bar da praia. Leva luvas e água.',
        data: { campaignId: 'c1' },
        date: new Date(2027, 2, 19, 18),
      },
    ]);
  });

  it.each([
    ['no primeiro dia do ano, avisa a 31 de dezembro', '2028-01-01', new Date(2027, 11, 31, 18)],
    ['a 1 de março, avisa no último dia de fevereiro', '2028-03-01', new Date(2028, 1, 29, 18)],
  ])('%s', async (_name, startDate, date) => {
    expect((await scheduled(campaign({ startDate, endDate: startDate })))[0].date).toEqual(date);
  });

  it('não avisa quando as 18h da véspera já passaram', async () => {
    jest.setSystemTime(new Date(2027, 2, 19, 17, 59));
    expect(await scheduled(campaign())).toHaveLength(1);
    jest.setSystemTime(new Date(2027, 2, 19, 18, 0));
    expect(await scheduled(campaign())).toHaveLength(0);
  });

  it('só avisa de inscrições ativas em campanhas por cancelar', async () => {
    const registration = { id: 'r1', role: 0, status: 1, attendance: null };
    const found = await scheduled(
      campaign({ id: 'desistiu', viewerRegistration: { ...registration, status: 2 } }),
      campaign({ id: 'nunca-inscrito', viewerRegistration: null }),
      campaign({ id: 'cancelada', editStatus: 'cancelada' }),
      campaign({ id: 'pendente', viewerRegistration: { ...registration, status: 0 } }),
    );
    expect(found.map((r) => r.data)).toEqual([{ campaignId: 'pendente' }]);
  });

  it('apaga os antigos antes de marcar, para acompanhar uma mudança de dia', async () => {
    await scheduled(campaign());
    const [moved] = await scheduled(campaign({ startDate: '2027-03-27' }));
    expect(moved.date).toEqual(new Date(2027, 2, 26, 18));
    expect(mocked.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(2);
  });

  it('com os avisos desligados ou sem autorização, só apaga', async () => {
    await reminders.writeReminderPrefs({ eve: false, changes: true, news: false });
    expect(await scheduled(campaign())).toEqual([]);
    await reminders.writeReminderPrefs({ eve: true, changes: true, news: false });
    permission(false);
    expect(await scheduled(campaign())).toEqual([]);
    expect(mocked.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(2);
  });

  it('uma falha não impede a marcação seguinte', async () => {
    mocked.cancelAllScheduledNotificationsAsync.mockRejectedValueOnce(new Error('falhou'));
    expect(await scheduled(campaign())).toEqual([]);
    expect(await scheduled(campaign())).toHaveLength(1);
  });

  it('duas marcações ao mesmo tempo correm uma de cada vez', async () => {
    const steps: string[] = [];
    mocked.cancelAllScheduledNotificationsAsync.mockImplementation(async () => void steps.push('apagar'));
    mocked.scheduleNotificationAsync.mockImplementation(async () => {
      steps.push('marcar');
      return 'id';
    });
    await Promise.all([reminders.syncReminders([campaign()]), reminders.syncReminders([campaign()])]);
    expect(steps).toEqual(['apagar', 'marcar', 'apagar', 'marcar']);
  });

  describe('em Lisboa, quando a hora muda no domingo', () => {
    useTimeZone('Europe/Lisbon');

    it('continua a avisar às 18h locais', async () => {
      const [spring] = await scheduled(campaign({ startDate: '2027-03-29' }));
      expect(spring.date.toISOString()).toBe('2027-03-28T17:00:00.000Z');
      const [autumn] = await scheduled(campaign({ startDate: '2027-11-01' }));
      expect(autumn.date.toISOString()).toBe('2027-10-31T18:00:00.000Z');
    });
  });
});

describe('autorização para avisar', () => {
  it('distingue autorizado, por perguntar e recusado', async () => {
    expect(await reminders.reminderPermission()).toBe('granted');
    permission(false, true);
    expect(await reminders.reminderPermission()).toBe('unasked');
    permission(false, false);
    expect(await reminders.reminderPermission()).toBe('denied');
  });

  it('a app só pergunta uma vez, quer a pessoa aceite ou salte', async () => {
    permission(false);
    expect(await reminders.shouldAskForReminders()).toBe(true);
    await reminders.skipReminders();
    expect(await reminders.shouldAskForReminders()).toBe(false);

    mockStorage.clear();
    mocked.requestPermissionsAsync.mockResolvedValue({ granted: true } as Notifications.NotificationPermissionsStatus);
    expect(await reminders.askReminderPermission()).toBe(true);
    expect(await reminders.shouldAskForReminders()).toBe(false);
  });

  it('por omissão avisa na véspera e das mudanças, mas não das novidades', async () => {
    expect(await reminders.readReminderPrefs()).toEqual({ eve: true, changes: true, news: false });
  });

  it('preferências estragadas voltam às de origem', async () => {
    mockStorage.set('avisos', '{estragado');
    expect(await reminders.readReminderPrefs()).toEqual({ eve: true, changes: true, news: false });
  });
});
