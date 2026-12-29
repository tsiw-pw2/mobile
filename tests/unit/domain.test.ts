import { ApiError, NETWORK_ERROR_MESSAGE } from '@/api/client';
import type { HistoryItem, Role } from '@/api/types';
import * as d from '@/lib/domain';
import { profile } from './helpers/data';
import { freezeTime } from './helpers/time';

// O separador dos milhares é um espaço que não quebra a linha.
const plain = (text: string) => text.replace(/\s/g, ' ');

describe('papéis', () => {
  it('usa o papel enviado pela API e, sem ele, os campos antigos', () => {
    expect(d.roleOf(profile({ role: 'organizer', isAdmin: true }))).toBe('organizer');
    expect(d.roleOf(profile({ isAdmin: true, isOrganizer: true }))).toBe('admin');
    expect(d.roleOf(profile({ isOrganizer: true }))).toBe('organizer');
    expect(d.roleOf(profile())).toBe('volunteer');
    expect(d.roleOf(null)).toBeNull();
  });

  it.each<[Role, boolean, string]>([
    ['admin', true, 'Administrador'],
    ['organizer', true, 'Organizador'],
    ['volunteer', false, 'Voluntário'],
  ])('%s: pode gerir = %s', (role, manages, label) => {
    expect(d.canManage(profile({ role }))).toBe(manages);
    expect(d.roleLabel(role)).toBe(label);
  });

  it('um visitante não gere nada', () => {
    expect(d.canManage(null)).toBe(false);
    expect(d.canManage(undefined)).toBe(false);
  });
});

describe('estados e motivos para não inscrever', () => {
  it('aceita inscrições nas planeadas e nas abertas', () => {
    const open = d.CAMPAIGN_STATUSES.filter(({ key }) => d.campaignBlockMessage({ editStatus: key, viewerEnrollBlockReason: null }) === null);
    expect(open.map((s) => s.label)).toEqual(['Planeada', 'Inscrições abertas']);
  });

  it.each([
    ['campaign_started', 'Esta campanha já começou.'],
    ['campaign_full', 'Esta campanha já não tem vagas.'],
  ])('%s', (reason, message) => {
    expect(d.campaignBlockMessage({ editStatus: 'aberta_inscricoes', viewerEnrollBlockReason: reason })).toBe(message);
  });

  it('um estado desconhecido mostra um traço', () => {
    expect(d.statusInfo('novo_estado').label).toBe('—');
    expect(d.statusInfo(null).label).toBe('—');
  });

  it('nomes dos estados da inscrição', () => {
    expect([0, 1, 2].map(d.registrationStatusLabel)).toEqual(['Pendente', 'Confirmada', 'Cancelada']);
  });
});

describe('participationInfo', () => {
  beforeEach(() => freezeTime(new Date(2027, 2, 20, 8)));
  afterEach(() => jest.useRealTimers());

  const item = (changes: Partial<HistoryItem>, startDate = '2027-03-19', statusKey: HistoryItem['campaign']['statusKey'] = 'concluida'): HistoryItem => ({
    id: 'r1',
    status: 1,
    attendance: null,
    campaign: { id: 'c1', title: 'Limpeza', startDate, endDate: startDate, statusKey },
    ...changes,
  });

  it.each([
    ['veio', item({ attendance: true }), 'Presença confirmada'],
    ['não veio', item({ attendance: false }), 'Faltaste'],
    ['ainda ninguém marcou', item({}), 'Presença por confirmar'],
    ['é hoje', item({}, '2027-03-20'), 'Presença por confirmar'],
    ['é amanhã', item({}, '2027-03-21'), 'Inscrição confirmada'],
    ['é amanhã e falta confirmar', item({ status: 0 }, '2027-03-21'), 'Inscrição pendente'],
    ['a pessoa desistiu', item({ status: 2 }, '2027-03-21'), 'Inscrição cancelada'],
    ['a campanha foi cancelada', item({}, '2027-03-21', 'cancelada'), 'Campanha cancelada'],
  ])('%s', (_name, history, label) => {
    expect(d.participationInfo(history).label).toBe(label);
  });
});

describe('vagas', () => {
  const badge = (vacancies: number | null, registrationsCount: number) => d.vacanciesBadge({ vacancies, registrationsCount }).label;

  it.each([
    [null, 80, 'Sem limite de vagas'],
    [20, 3, '17 vagas'],
    [20, 14, '6 vagas'],
    [20, 15, 'Últimas 5 vagas'],
    [20, 19, 'Última vaga'],
    [20, 20, 'Lotada'],
    [20, 22, 'Lotada'],
  ])('limite %s e %i inscritos: %s', (vacancies, count, label) => {
    expect(badge(vacancies, count)).toBe(label);
  });

  it('depois de começar, as vagas já não interessam', () => {
    expect(d.vacanciesBadge({ vacancies: 20, registrationsCount: 3, hasStarted: true }).label).toBe('Já começou');
  });

  it('nunca mostra vagas negativas', () => {
    expect(d.freePlaces({ vacancies: 20, registrationsCount: 22 })).toBe(0);
    expect(d.freePlaces({ vacancies: null, registrationsCount: 22 })).toBeNull();
  });

  it('conta os inscritos no singular e no plural', () => {
    expect(d.enrolledLabel({ vacancies: 20, registrationsCount: 1 })).toBe('1 de 20 inscritos');
    expect(d.enrolledLabel({ vacancies: null, registrationsCount: 1 })).toBe('1 inscrito');
    expect(d.enrolledLabel({ vacancies: null, registrationsCount: 0 })).toBe('0 inscritos');
  });
});

describe('distritos', () => {
  it('são os 18 do continente, sem códigos repetidos', () => {
    expect(new Set(d.DISTRICTS.map((x) => x.code)).size).toBe(18);
  });

  it('aceita o nome ou o código', () => {
    expect(d.districtCodeFromLabel('Setúbal')).toBe('setubal');
    expect(d.districtCodeFromLabel(' VIANA DO CASTELO ')).toBe('viana_do_castelo');
    expect(d.districtLabel('braganca')).toBe('Bragança');
    expect(d.districtLabel('Évora')).toBe('Évora');
  });

  it('um distrito fora da lista mantém o nome recebido', () => {
    expect(d.districtCodeFromLabel('Madeira')).toBeNull();
    expect(d.districtLabel('Madeira')).toBe('Madeira');
    expect(d.districtLabel(null)).toBe('—');
  });

  it('não repete o nome quando o concelho e o distrito são iguais', () => {
    expect(d.placeLabel({ municipality: 'Porto', district: 'porto' })).toBe('Porto');
    expect(d.placeLabel({ municipality: 'Matosinhos', district: 'porto' })).toBe('Matosinhos, Porto');
    expect(d.placeLabel({ municipality: null, district: 'faro' })).toBe('Faro');
    expect(d.placeLabel({})).toBe('');
  });
});

describe('números e pesos', () => {
  it.each([
    [0, '0 kg'],
    [2.5, '2,5 kg'],
    ['12.340', '12,3 kg'],
    [0.25, '0,25 kg'],
    [0.005, '0,005 kg'],
    [84, '84 kg'],
    [12345.6, '12 345,6 kg'],
    [null, '0 kg'],
    ['abc', '—'],
  ])('%s kg', (value, text) => {
    expect(plain(d.formatKg(value))).toBe(text);
  });

  it('singular, plural e milhares', () => {
    expect(d.plural(1, 'praia', 'praias')).toBe('1 praia');
    expect(d.plural(0, 'praia', 'praias')).toBe('0 praias');
    expect(plain(d.plural(12000, 'pessoa', 'pessoas'))).toBe('12 000 pessoas');
  });
});

describe('nomes', () => {
  it.each([
    ['Ana Maria da Silva', 'AS', 'Ana'],
    ['  élio   costa ', 'ÉC', 'élio'],
    ['Ana', 'A', 'Ana'],
    ['', '?', ''],
    [null, '?', ''],
  ])('%s', (name, initials, first) => {
    expect(d.initials(name)).toBe(initials);
    expect(d.firstName(name)).toBe(first);
  });

  it.each([
    ['Praia de Matosinhos', 'Matosinhos'],
    ['Praia da Nazaré', 'Nazaré'],
    ['praia dos Pescadores', 'Pescadores'],
    ['Praia Azul', 'Azul'],
    ['Costa Nova', 'Costa Nova'],
    ['Praia Dourada', 'Dourada'],
    ['Praia ', 'Praia '],
  ])('%s, onde há pouco espaço: %s', (name, short) => {
    expect(d.shortBeach(name)).toBe(short);
  });

  it('o que levar', () => {
    expect(d.whatToBringLabel([])).toBe('Leva luvas, chapéu e água');
    expect(d.whatToBringLabel(['Luvas'])).toBe('Leva luvas');
    expect(d.whatToBringLabel(['Luvas', 'Água'])).toBe('Leva luvas e água');
    expect(d.whatToBringLabel(['Luvas', 'Chapéu', 'Água'])).toBe('Leva luvas, chapéu e água');
  });
});

describe('errorMessage', () => {
  it('traduz as mensagens conhecidas da API', () => {
    expect(d.errorMessage(new ApiError(401, 'Invalid credentials'))).toBe('Credenciais inválidas.');
    expect(d.errorMessage(new ApiError(400, 'Minimum age not met'))).toBe('Precisas de ter pelo menos 16 anos.');
  });

  it('mostra tal como estão as que já vêm em português', () => {
    expect(d.errorMessage(new ApiError(400, 'Já há 12 inscritos. Indica 12 vagas ou mais.'))).toBe('Já há 12 inscritos. Indica 12 vagas ou mais.');
    expect(d.errorMessage(new ApiError(0, NETWORK_ERROR_MESSAGE))).toBe(NETWORK_ERROR_MESSAGE);
  });

  it.each([
    [400, 'Dados inválidos. Verifica os campos.'],
    [403, 'Não tens permissão para esta ação.'],
    [404, 'Já não encontrámos o que procuras. Pode ter sido eliminado.'],
    [500, 'Ocorreu um erro. Tenta outra vez.'],
  ])('erro %i com texto técnico: %s', (status, message) => {
    expect(d.errorMessage(new ApiError(status, 'SequelizeDatabaseError at line 3'))).toBe(message);
  });

  it('nunca mostra erros do JavaScript', () => {
    expect(d.errorMessage(new TypeError('undefined is not a function'))).toBe('Ocorreu um erro. Tenta outra vez.');
    expect(d.errorMessage('falhou', 'Não foi possível guardar.')).toBe('Não foi possível guardar.');
  });
});
