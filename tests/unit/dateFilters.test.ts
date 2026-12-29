import { dateFilterRange } from '@/lib/dateFilters';

const day = (year: number, month: number, date: number, hour = 12) => new Date(year, month - 1, date, hour);

describe('dateFilterRange', () => {
  it('conta 7 dias a partir de hoje', () => {
    expect(dateFilterRange('week', new Date(2026, 11, 28))).toEqual({ from: '2026-12-28', to: '2027-01-04' });
  });

  it.each([
    ['numa quarta-feira, o sábado e o domingo seguintes', day(2027, 3, 17), '2027-03-20', '2027-03-21'],
    ['na sexta-feira à noite, o dia seguinte e domingo', day(2027, 3, 19, 23), '2027-03-20', '2027-03-21'],
    ['no sábado, hoje e amanhã', day(2027, 3, 20), '2027-03-20', '2027-03-21'],
    ['no domingo, só hoje', day(2027, 3, 21), '2027-03-21', '2027-03-21'],
    ['na passagem de ano, já em janeiro', day(2026, 12, 31), '2027-01-02', '2027-01-03'],
    ['quando o sábado é o último dia do mês', day(2027, 7, 28), '2027-07-31', '2027-08-01'],
  ])('fim de semana: %s', (_name, today, from, to) => {
    expect(dateFilterRange('weekend', today)).toEqual({ from, to });
  });

  it.each([
    ['fevereiro de um ano comum', day(2027, 2, 10), '2027-02-01', '2027-02-28'],
    ['fevereiro de um ano bissexto', day(2028, 2, 29), '2028-02-01', '2028-02-29'],
    ['dezembro, no último minuto', new Date(2026, 11, 31, 23, 59), '2026-12-01', '2026-12-31'],
  ])('este mês: %s', (_name, today, from, to) => {
    expect(dateFilterRange('month', today)).toEqual({ from, to });
  });

  it.each([
    ['de 31 de janeiro passa a fevereiro inteiro', day(2027, 1, 31), '2027-02-01', '2027-02-28'],
    ['de dezembro passa a janeiro do ano seguinte', day(2026, 12, 27), '2027-01-01', '2027-01-31'],
    ['de fevereiro passa a março com 31 dias', day(2027, 2, 28), '2027-03-01', '2027-03-31'],
  ])('próximo mês: %s', (_name, today, from, to) => {
    expect(dateFilterRange('nextMonth', today)).toEqual({ from, to });
  });

  it('"Já começaram" vai até hoje e não tem início', () => {
    expect(dateFilterRange('past', day(2027, 3, 20))).toEqual({ to: '2027-03-20' });
  });

  it('usa o dia do telemóvel logo a seguir à meia-noite', () => {
    expect(dateFilterRange('week', new Date(2027, 6, 1, 0, 5)).from).toBe('2027-07-01');
  });
});
