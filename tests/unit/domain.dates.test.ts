import * as d from '@/lib/domain';
import { campaign, profile } from './helpers/data';
import { freezeTime, useTimeZone } from './helpers/time';

afterEach(() => jest.useRealTimers());

describe('datas em português', () => {
  it.each([
    ['formatDate', d.formatDate, '2027-03-05', '05/03/2027'],
    ['shortDay', d.shortDay, '2027-03-20', 'Sáb, 20 mar'],
    ['longDay', d.longDay, '2027-03-20', 'Sábado, 20 de março'],
    ['longDay de segunda', d.longDay, '2027-02-15', 'Segunda-feira, 15 de fevereiro'],
    ['fullDate', d.fullDate, '2027-03-20', '20 de março de 2027'],
    ['fullDate no fim do ano', d.fullDate, '2026-12-31', '31 de dezembro de 2026'],
    ['fullDate a 29 de fevereiro', d.fullDate, '2028-02-29', '29 de fevereiro de 2028'],
    ['dayMonth', d.dayMonth, '2027-05-01', '1 de maio'],
    ['compactDate', d.compactDate, '2027-02-20', '20 fev 2027'],
  ])('%s', (_name, format, iso, expected) => {
    expect(format(iso)).toBe(expected);
  });

  it('sem data mostra um traço, e uma data que não se percebe fica como veio', () => {
    expect(d.formatDate(null)).toBe('—');
    expect(d.formatDateTime(undefined)).toBe('—');
    expect(d.formatDate('2027-02-30')).toBe('2027-02-30');
    expect(d.formatDateTime('ontem')).toBe('ontem');
  });

  it('um dia ou vários dias', () => {
    expect(d.daysLabel({ startDate: '2027-03-20', endDate: '2027-03-20' })).toBe('Sábado, 20 de março');
    expect(d.daysLabel({ startDate: '2026-12-31', endDate: '2027-01-02' })).toBe('31 de dezembro a 2 de janeiro');
  });

  it('horas da limpeza', () => {
    expect(d.hoursLabel({ meetingTime: '09:30:00', endTime: '12:30:00' })).toBe('09:30 às 12:30');
    expect(d.hoursLabel({ meetingTime: '09:30:00', endTime: null })).toBe('Às 09:30');
    expect(d.hoursLabel({ meetingTime: null, endTime: '12:30:00' })).toBe('Hora a definir');
  });

  it('duração em horas, com 3 horas quando falta o fim e nunca menos de meia hora', () => {
    expect(d.durationHours({ meetingTime: '09:30:00', endTime: '13:00:00' })).toBe(3.5);
    expect(d.durationHours({ meetingTime: '09:30:00', endTime: null })).toBe(3);
    expect(d.durationHours({ meetingTime: '09:30:00', endTime: '09:40:00' })).toBe(0.5);
  });

  it('dateAt abre o seletor hoje, à hora pedida', () => {
    freezeTime(new Date(2027, 2, 20, 18, 45, 12));
    expect(d.dateAt('09:30')).toEqual(new Date(2027, 2, 20, 9, 30, 0, 0));
  });
});

describe('hoje e amanhã', () => {
  it.each([
    ['fim de ano', new Date(2026, 11, 31, 23, 59), '2026-12-31', '2027-01-01'],
    ['fim de fevereiro', new Date(2027, 1, 28, 0, 1), '2027-02-28', '2027-03-01'],
    ['véspera de 29 de fevereiro', new Date(2028, 1, 28, 12), '2028-02-28', '2028-02-29'],
  ])('%s', (_name, now, today, tomorrow) => {
    freezeTime(now);
    expect(d.todayIso()).toBe(today);
    expect(d.tomorrowIso()).toBe(tomorrow);
  });
});

describe.each(['Europe/Lisbon', 'Atlantic/Azores'])('fuso %s', (zone) => {
  useTimeZone(zone);

  it('o dia de uma data não muda, mesmo que venha com hora em UTC', () => {
    expect(d.formatDate('2027-01-01T00:00:00.000Z')).toBe('01/01/2027');
    expect(d.formatDate('2027-07-10T23:30:00.000Z')).toBe('10/07/2027');
    expect(d.longDay('2027-01-01T00:00:00.000Z')).toBe('Sexta-feira, 1 de janeiro');
  });

  it('amanhã está certo nos dias em que a hora muda', () => {
    freezeTime(new Date(2027, 2, 27, 23, 30));
    expect(d.tomorrowIso()).toBe('2027-03-28');
    jest.setSystemTime(new Date(2027, 9, 31, 0, 10));
    expect(d.todayIso()).toBe('2027-10-31');
    expect(d.tomorrowIso()).toBe('2027-11-01');
  });
});

describe('hora de um comentário em Lisboa', () => {
  useTimeZone('Europe/Lisbon');

  it('mostra a hora local, no inverno e no verão', () => {
    expect(d.formatDateTime('2027-01-15T23:30:00.000Z')).toBe('15/01/2027 23:30');
    expect(d.formatDateTime('2027-07-15T23:30:00.000Z')).toBe('16/07/2027 00:30');
  });
});

describe('campaignHasStarted', () => {
  const c = campaign();

  it('começa exatamente à hora marcada', () => {
    freezeTime(new Date(2027, 2, 20, 9, 29, 59));
    expect(d.campaignHasStarted(c)).toBe(false);
    jest.setSystemTime(new Date(2027, 2, 20, 9, 30));
    expect(d.campaignHasStarted(c)).toBe(true);
  });

  it('sem hora marcada, conta desde o início do dia', () => {
    freezeTime(new Date(2027, 2, 19, 23, 59));
    expect(d.campaignHasStarted({ ...c, meetingTime: null })).toBe(false);
    jest.setSystemTime(new Date(2027, 2, 20, 0, 0));
    expect(d.campaignHasStarted({ ...c, meetingTime: null })).toBe(true);
  });

  it('acredita na API quando ela diz que já começou', () => {
    freezeTime(new Date(2027, 2, 1));
    expect(d.campaignHasStarted({ ...c, hasStarted: true })).toBe(true);
  });
});

describe('campaignHasEnded', () => {
  it('acaba à hora de fim do último dia', () => {
    const c = campaign({ startDate: '2026-12-31', endDate: '2027-01-01' });
    freezeTime(new Date(2026, 11, 31, 20));
    expect(d.campaignHasEnded(c)).toBe(false);
    jest.setSystemTime(new Date(2027, 0, 1, 12, 29));
    expect(d.campaignHasEnded(c)).toBe(false);
    jest.setSystemTime(new Date(2027, 0, 1, 12, 30));
    expect(d.campaignHasEnded(c)).toBe(true);
  });

  it('sem hora de fim, dura o dia todo', () => {
    freezeTime(new Date(2027, 2, 20, 22));
    expect(d.campaignHasEnded(campaign({ endTime: null }))).toBe(false);
    jest.setSystemTime(new Date(2027, 2, 21, 0, 0));
    expect(d.campaignHasEnded(campaign({ endTime: null }))).toBe(true);
  });

  it('dada por concluída, acabou mesmo antes da hora', () => {
    freezeTime(new Date(2027, 2, 20, 10));
    expect(d.campaignHasEnded(campaign({ editStatus: 'concluida' }))).toBe(true);
  });
});

describe('idade mínima de 16 anos', () => {
  beforeEach(() => freezeTime(new Date(2027, 2, 20, 0, 5)));

  it('conta os anos completos', () => {
    expect(d.ageFromBirthDate('2011-03-20')).toBe(16);
    expect(d.ageFromBirthDate('2011-03-21')).toBe(15);
  });

  it('sem data, ou com uma data que não existe, não há idade', () => {
    expect(d.ageFromBirthDate(null)).toBeNull();
    expect(d.ageFromBirthDate('')).toBeNull();
    expect(d.ageFromBirthDate('2011-02-30')).toBeNull();
  });

  it('deixa inscrever no dia em que faz 16 anos, mas não na véspera', () => {
    expect(d.enrollmentBlockMessage(profile({ birthDate: '2011-03-20' }))).toBeNull();
    expect(d.enrollmentBlockMessage(profile({ birthDate: '2011-03-21' }))).toBe('Precisas de ter pelo menos 16 anos para te inscreveres.');
  });

  it('sem data de nascimento, pede para a indicar', () => {
    expect(d.enrollmentBlockMessage(profile({ birthDate: null }))).toBe('Indica a tua data de nascimento no perfil para te inscreveres.');
  });

  it('quem nasceu a 29 de fevereiro faz 16 anos a 29 de fevereiro', () => {
    jest.setSystemTime(new Date(2028, 1, 28, 23, 59));
    expect(d.ageFromBirthDate('2012-02-29')).toBe(15);
    jest.setSystemTime(new Date(2028, 1, 29, 0, 0));
    expect(d.ageFromBirthDate('2012-02-29')).toBe(16);
  });
});
