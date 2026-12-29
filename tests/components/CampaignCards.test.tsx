import './support/mocks';
import { navigation } from './support/router';
import { screen, userEvent } from '@testing-library/react-native';
import type { CampaignListItem, MapPin } from '@/api/types';
import { CampaignListCard } from '@/components/CampaignCards';
import { listItem, pin } from './support/data';
import { freezeClock, renderApp, TODAY, TOMORROW } from './support/render';

const show = (item: Partial<CampaignListItem> = {}, place?: Partial<MapPin>) => renderApp(<CampaignListCard item={listItem(item)} pin={place && pin(place)} />);
const card = () => screen.getByRole('button');

beforeEach(() => void freezeClock());

it('abre a página da campanha', async () => {
  await show();
  await userEvent.setup().press(card());
  expect(navigation.push).toHaveBeenCalledWith('/campaign/c1');
});

it('lê-se de seguida: nome, quando, onde e estado', async () => {
  await show({ startDate: TOMORROW }, {});
  expect(card()).toHaveAccessibleName('Limpeza de março, Amanhã, às 09:30, Praia de Matosinhos, 12 vagas');
});

it.each<[string, Partial<CampaignListItem>, Partial<MapPin> | undefined]>([
  ['Hoje, às 09:30', { startDate: TODAY }, {}],
  ['Hoje', { startDate: TODAY }, undefined],
  ['Amanhã', { startDate: TOMORROW }, { meetingTime: null }],
  ['Daqui a 10 dias, às 09:30', { startDate: '2027-03-20' }, {}],
  ['20 mar 2027 a 22 mar 2027, às 09:30', { startDate: '2027-03-20', endDate: '2027-03-22' }, {}],
  ['A decorrer', { startDate: '2027-03-09', endDate: TODAY, statusKey: 'em_progresso' }, {}],
  ['9 mar 2027', { startDate: '2027-03-09' }, undefined],
  ['20 fev 2027', { startDate: '2027-02-20', statusKey: 'concluida' }, undefined],
  ['20 mar 2027', { startDate: '2027-03-20', statusKey: 'cancelada' }, undefined],
])('diz quando é: %s', async (when, item, place) => {
  await show(item, place);
  expect(screen.getByText(when)).toBeOnTheScreen();
});

it.each<[string, Partial<CampaignListItem>, Partial<MapPin> | undefined]>([
  ['12 vagas', {}, {}],
  ['Últimas 5 vagas', {}, { registrationsCount: 35 }],
  ['Última vaga', {}, { registrationsCount: 39 }],
  ['Lotada', {}, { registrationsCount: 40 }],
  ['Sem limite de vagas', {}, { vacancies: null }],
  ['Já começou', {}, { hasStarted: true }],
  ['Inscrições abertas', {}, undefined],
  ['Inscrições encerradas', { statusKey: 'encerrada_inscricoes' }, {}],
  ['Planeada', { statusKey: 'planeada' }, undefined],
  ['Em progresso', { statusKey: 'em_progresso' }, {}],
  ['Concluída', { statusKey: 'concluida' }, undefined],
  ['Cancelada', { statusKey: 'cancelada' }, undefined],
])('etiqueta: %s', async (label, item, place) => {
  await show(item, place);
  expect(screen.getByText(label)).toBeOnTheScreen();
});

it('sem praia, não mostra o travessão', async () => {
  await show({ beach: '—' });
  expect(screen.queryByText('—')).not.toBeOnTheScreen();
});

// BUG: CampaignCards.tsx:39 — o nome para o leitor de ecrã inclui o "—" que o cartão esconde.
it('sem praia, o leitor de ecrã não diz o travessão', async () => {
  await show({ beach: '—' });
  expect(card()).toHaveAccessibleName('Limpeza de março, Daqui a 10 dias, Inscrições abertas');
});
