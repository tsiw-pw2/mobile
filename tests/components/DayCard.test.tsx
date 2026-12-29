import './support/mocks';
import { isFocused, navigation } from './support/router';
import { screen, userEvent } from '@testing-library/react-native';
import { Linking } from 'react-native';
import * as services from '@/api/services';
import type { CampaignDetails, CampaignListItem, MapPin } from '@/api/types';
import { DayCard } from '@/components/DayCard';
import { campaign, listItem, listItemOf, organizer, page, pin, today, volunteer } from './support/data';
import { freezeClock, renderApp, signInAs, stored, TODAY, TOMORROW, wait } from './support/render';

const user = userEvent.setup();
const onSelectBeach = jest.fn();
const button = (name: string) => screen.getByRole('button', { name });
const getCampaign = jest.mocked(services.getCampaign);

const QR = { pathname: '/presence', params: { campaign: 'c1', mode: 'show' } };
// Como a app guarda o que já se sabia de uma campanha: dia, hora e local.
const known = (day: string, time: string, place: string) => stored.set('conhecidas:u1', { c1: [day, time, place].join('|') });

type Data = { mine?: CampaignDetails[]; others?: CampaignListItem[]; organizing?: CampaignListItem[]; pins?: MapPin[] };

async function show({ mine = [], others = [], organizing = [], pins = [] }: Data = {}) {
  jest.mocked(services.listCampaigns).mockImplementation(async ({ scope }) => page(scope === 'organizing' ? organizing : [...mine.map(listItemOf), ...others]));
  getCampaign.mockImplementation(async (id) => mine.find((c) => c.id === id)!);
  const view = await renderApp(<DayCard pins={pins} onSelectBeach={onSelectBeach} />);
  await wait(10);
  return view;
}
const isEmpty = () => expect(screen.queryByRole('button')).not.toBeOnTheScreen();

beforeEach(() => {
  freezeClock();
  stored.clear();
  signInAs(volunteer);
});

it('sem sessão, não mostra nada nem faz pedidos', async () => {
  signInAs(null);
  await show({ mine: [today()] });
  isEmpty();
  expect(services.listCampaigns).not.toHaveBeenCalled();
});

it('sem inscrições, não mostra nada', async () => {
  await show();
  isEmpty();
});

it('uma inscrição daqui a dias ainda não tem cartão', async () => {
  await show({ mine: [campaign()] });
  isEmpty();
});

describe('hoje', () => {
  it('mostra o QR, que se pode esconder', async () => {
    await show({ mine: [today()] });
    expect(screen.getByText('É hoje, Inês')).toBeOnTheScreen();
    expect(screen.getByText('Matosinhos, 11:00, Junto à Anémona')).toBeOnTheScreen();
    expect(screen.getByLabelText('Código QR de presença')).toBeOnTheScreen();
    expect(screen.getByText('Mostra à chegada')).toBeOnTheScreen();
    await user.press(button('Esconder o meu QR'));
    expect(screen.queryByLabelText('Código QR de presença')).not.toBeOnTheScreen();
    await user.press(button('Mostrar o meu QR'));
    expect(screen.getByLabelText('Código QR de presença')).toBeOnTheScreen();
  });

  it('depois de começar, diz a quem mostrar', async () => {
    await show({ mine: [today({ meetingTime: '09:30' })] });
    expect(screen.getByText('Mostra a quem organiza')).toBeOnTheScreen();
  });

  it('quando a presença é confirmada, abre o QR sozinho e passa a mostrar os quilos', async () => {
    const mine = [today()];
    await show({ mine });
    expect(navigation.push).not.toHaveBeenCalled();
    mine[0] = today({ attendance: true, kg: 12.5 });
    await wait(5_100);
    expect(navigation.push).toHaveBeenCalledTimes(1);
    expect(navigation.push).toHaveBeenCalledWith(QR);
    expect(screen.getByText('Já recolhemos 12,5 kg')).toBeOnTheScreen();
    await user.press(button('Ver a campanha'));
    expect(navigation.push).toHaveBeenLastCalledWith('/campaign/c1');
  });

  it('com outro ecrã por cima do mapa, a presença confirmada não abre nada', async () => {
    isFocused.mockReturnValue(false);
    const mine = [today()];
    await show({ mine });
    mine[0] = today({ attendance: true, kg: 12.5 });
    await wait(5_100);
    expect(screen.getByText('Já recolhemos 12,5 kg')).toBeOnTheScreen();
    expect(navigation.push).not.toHaveBeenCalled();
    isFocused.mockReturnValue(true);
  });

  it('já confirmada ao abrir a app, não abre nada sozinho', async () => {
    await show({ mine: [today({ attendance: true })] });
    expect(screen.getByText('Bom trabalho')).toBeOnTheScreen();
    expect(screen.getByText('A tua presença está confirmada')).toBeOnTheScreen();
    expect(navigation.push).not.toHaveBeenCalled();
  });
});

describe('amanhã', () => {
  const tomorrow = campaign({ startDate: TOMORROW, endDate: TOMORROW });

  it('lembra a hora e o local, com o QR à mão', async () => {
    await show({ mine: [tomorrow] });
    expect(screen.getByText('É amanhã às 09:30')).toBeOnTheScreen();
    expect(screen.getByText('Matosinhos, Junto à Anémona')).toBeOnTheScreen();
    await user.press(button('O meu QR'));
    expect(navigation.push).toHaveBeenCalledWith(QR);
  });

  it('"Como chegar" abre o mapa do telemóvel na praia', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await show({ mine: [tomorrow] });
    await user.press(button('Como chegar'));
    expect(open).toHaveBeenCalledWith('https://maps.apple.com/?daddr=41.177900,-8.691700');
    open.mockRestore();
  });
});

describe('depois de acabar', () => {
  const ended = (changes: Parameters<typeof campaign>[0]) => campaign({ startDate: '2027-03-09', endDate: '2027-03-09', ...changes });

  it('quem esteve lá vê o que se recolheu', async () => {
    await show({ mine: [ended({ attendance: true, kg: 80 })] });
    expect(screen.getByText('Recolhemos 80 kg')).toBeOnTheScreen();
    await user.press(button('Ver o que fizemos'));
    expect(navigation.push).toHaveBeenCalledWith('/campaign/c1/result');
  });

  it('sem pesos registados, só diz que acabou', async () => {
    await show({ mine: [ended({ attendance: true })] });
    expect(screen.getByText('A limpeza acabou')).toBeOnTheScreen();
  });

  it('quem não foi confirmado é avisado', async () => {
    await show({ mine: [ended({ attendance: null })] });
    expect(screen.getByText('Estiveste lá?')).toBeOnTheScreen();
    expect(screen.getByText('A tua presença não foi confirmada')).toBeOnTheScreen();
    expect(button('Saber mais')).toBeOnTheScreen();
  });

  it('fechar o aviso esconde-o de vez', async () => {
    const mine = [ended({ attendance: true, kg: 80 })];
    const { unmount } = await show({ mine });
    await user.press(button('Fechar aviso'));
    isEmpty();
    await unmount();
    await show({ mine });
    isEmpty();
  });
});

describe('mudanças', () => {
  it('a primeira vez que vê uma campanha não é uma mudança', async () => {
    await show({ mine: [campaign()] });
    isEmpty();
    expect(stored.get('conhecidas:u1')).toEqual({ c1: '2027-03-20|09:30|Junto à Anémona' });
  });

  it.each([
    ['O dia mudou', 'Agora é Sáb, 20 mar', () => known('2027-03-21', '09:30', 'Junto à Anémona')],
    ['A hora mudou', 'Agora é às 09:30', () => known('2027-03-20', '08:00', 'Junto à Anémona')],
    ['O local mudou', 'Agora é em Junto à Anémona', () => known('2027-03-20', '09:30', 'No parque')],
  ])('avisa: %s', async (title, text, before) => {
    before();
    await show({ mine: [campaign()] });
    expect(screen.getByText(title)).toBeOnTheScreen();
    expect(screen.getByText(text)).toBeOnTheScreen();
    expect(button('O meu QR')).toBeOnTheScreen();
    await user.press(button('Fechar aviso'));
    isEmpty();
    expect(stored.get('conhecidas:u1')).toEqual({ c1: '2027-03-20|09:30|Junto à Anémona' });
  });

  // BUG: DayCard.tsx:30 — sem hora marcada, o texto fica "Agora é às undefined".
  it('se a hora deixar de estar marcada, não mostra "undefined"', async () => {
    known('2027-03-20', '09:30', 'Junto à Anémona');
    await show({ mine: [campaign({ meetingTime: null })] });
    expect(screen.getByText('A hora mudou')).toBeOnTheScreen();
    expect(screen.queryByText(/undefined/)).not.toBeOnTheScreen();
  });

  it.each([
    ['A limpeza de hoje não se realiza', TODAY],
    ['A limpeza de amanhã não se realiza', TOMORROW],
    ['A limpeza de sáb, 20 mar não se realiza', '2027-03-20'],
  ])('avisa do cancelamento: %s', async (text, startDate) => {
    await show({ others: [listItem({ startDate, statusKey: 'cancelada' })] });
    expect(screen.getByText('Foi cancelada')).toBeOnTheScreen();
    expect(screen.getByText(text)).toBeOnTheScreen();
    await user.press(button('Ver outras limpezas'));
    expect(navigation.setParams).toHaveBeenCalledWith({ view: 'list' });
    isEmpty();
  });

  it('com os avisos de mudanças desligados, não avisa', async () => {
    stored.set('avisos', { eve: true, changes: false, news: false });
    known('2027-03-21', '09:30', 'Junto à Anémona');
    await show({ mine: [campaign()], others: [listItem({ id: 'c9', statusKey: 'cancelada' })] });
    isEmpty();
  });
});

describe('novidades', () => {
  const visited = listItem({ id: 'c0', startDate: '2027-01-10', statusKey: 'concluida' });
  const fresh = pin({ campaignId: 'c5' });

  it('avisa de uma limpeza nova numa praia onde já esteve', async () => {
    stored.set('avisos', { eve: true, changes: true, news: true });
    await show({ others: [visited], pins: [fresh] });
    expect(screen.getByText('Nova limpeza em Matosinhos')).toBeOnTheScreen();
    await user.press(button('Ver a limpeza'));
    expect(onSelectBeach).toHaveBeenCalledWith('p1');
    isEmpty();
  });

  it('por defeito, não avisa', async () => {
    await show({ others: [visited], pins: [fresh] });
    isEmpty();
  });
});

describe('quem organiza', () => {
  beforeEach(() => signInAs(organizer));

  it('entra direto no painel do dia', async () => {
    await show({ organizing: [listItem({ id: 'c3', startDate: TODAY, statusKey: 'em_progresso' })] });
    expect(screen.getByText('É hoje, em Matosinhos')).toBeOnTheScreen();
    await user.press(button('Abrir o painel do dia'));
    expect(navigation.push).toHaveBeenCalledWith('/campaign/c3/day');
  });

  it.each(['cancelada', 'concluida'] as const)('não mostra o painel de uma limpeza %s', async (statusKey) => {
    await show({ organizing: [listItem({ startDate: TODAY, statusKey })] });
    isEmpty();
  });

  it('um voluntário nunca vê esse painel', async () => {
    signInAs(volunteer);
    await show({ organizing: [listItem({ startDate: TODAY })] });
    isEmpty();
  });
});
