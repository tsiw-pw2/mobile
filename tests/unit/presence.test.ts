import { decodePresence, encodePresence, sortForPresence, toIsoDay } from '@/lib/presence';
import { listItem } from './helpers/data';
import { freezeTime, useTimeZone } from './helpers/time';

describe('QR de presença', () => {
  const ticket = { c: 'c1', r: 'r1', n: 'João "Zé" Conceição', t: 'Limpeza de março: São Jacinto' };

  it('lê o que foi escrito, com acentos e aspas', () => {
    expect(decodePresence(encodePresence(ticket))).toEqual(ticket);
  });

  it.each([
    ['um endereço', 'https://mariva.pt'],
    ['vazio', ''],
    ['outro JSON', '{"c":"c1","r":"r1"}'],
    ['um QR da Mariva cortado a meio', encodePresence(ticket).slice(0, 30)],
    ['um QR sem inscrição', 'mariva:presenca:{"v":1,"c":"c1"}'],
    ['ids que não são texto', 'mariva:presenca:{"c":1,"r":2}'],
    ['conteúdo nulo', 'mariva:presenca:null'],
  ])('ignora %s', (_name, data) => {
    expect(decodePresence(data)).toBeNull();
  });

  it('aceita um QR sem nome nem título', () => {
    expect(decodePresence('mariva:presenca:{"c":"c1","r":"r1"}')).toEqual({ c: 'c1', r: 'r1', n: '', t: '' });
  });
});

describe('toIsoDay', () => {
  it.each([
    ['05/03/2027', '2027-03-05'],
    ['2027-03-05', '2027-03-05'],
    ['2027-03-05T23:30:00.000Z', '2027-03-05'],
  ])('%s passa a %s', (value, expected) => {
    expect(toIsoDay(value)).toBe(expected);
  });
});

describe('sortForPresence', () => {
  const item = (id: string, startDate: string, endDate = startDate, statusKey = listItem().statusKey) => listItem({ id, startDate, endDate, statusKey });
  const order = (items: ReturnType<typeof item>[], today?: string) => sortForPresence(items, today).map((c) => c.id);

  it('põe primeiro a de hoje, depois as próximas e no fim as passadas', () => {
    const items = [
      item('passada-antiga', '01/02/2027'),
      item('daqui-a-um-mes', '20/04/2027'),
      item('hoje', '20/03/2027'),
      item('passada-recente', '19/03/2027'),
      item('amanha', '21/03/2027'),
    ];
    expect(order(items, '2027-03-20')).toEqual(['hoje', 'amanha', 'daqui-a-um-mes', 'passada-recente', 'passada-antiga']);
  });

  it('ordena por data e não por texto quando muda o mês ou o ano', () => {
    expect(order([item('janeiro', '02/01/2027'), item('dezembro', '30/12/2026')], '2026-12-27')).toEqual(['dezembro', 'janeiro']);
  });

  it('uma limpeza de vários dias conta até ao último dia', () => {
    const items = [item('amanha', '22/03/2027'), item('tres-dias', '19/03/2027', '21/03/2027')];
    expect(order(items, '2027-03-21')).toEqual(['tres-dias', 'amanha']);
    expect(order(items, '2027-03-22')).toEqual(['amanha', 'tres-dias']);
  });

  it('a que está em progresso vem primeiro, seja qual for a data', () => {
    expect(order([item('proxima', '21/03/2027'), item('a-decorrer', '10/03/2027', '10/03/2027', 'em_progresso')], '2027-03-20')[0]).toBe('a-decorrer');
  });

  it('deixa de fora só as canceladas', () => {
    const items = [item('cancelada', '20/03/2027', '20/03/2027', 'cancelada'), item('concluida', '19/03/2027', '19/03/2027', 'concluida')];
    expect(order(items, '2027-03-20')).toEqual(['concluida']);
  });

  it('não altera a lista recebida', () => {
    const items = [item('b', '22/03/2027'), item('a', '21/03/2027')];
    order(items, '2027-03-20');
    expect(items.map((c) => c.id)).toEqual(['b', 'a']);
  });

  describe('em Lisboa, no verão', () => {
    useTimeZone('Europe/Lisbon');
    afterEach(() => jest.useRealTimers());
    const items = [item('sabado', '11/07/2026'), item('sexta', '10/07/2026')];

    it('de manhã, mostra o bilhete de hoje', () => {
      freezeTime('2026-07-11T09:00:00+01:00');
      expect(order(items)).toEqual(['sabado', 'sexta']);
    });

    // ERRO em src/lib/presence.ts (sortForPresence): "hoje" é o dia em UTC, que no verão muda uma hora mais tarde.
    it('à meia-noite e meia, já mostra o bilhete do novo dia', () => {
      freezeTime('2026-07-11T00:30:00+01:00');
      expect(order(items)).toEqual(['sabado', 'sexta']);
    });
  });
});
