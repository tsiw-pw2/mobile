import './support/mocks';
import { navigation } from './support/router';
import { act, screen, userEvent } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { ApiError, NETWORK_ERROR_MESSAGE } from '@/api/client';
import * as services from '@/api/services';
import type { PublicCampaign } from '@/api/types';
import { EnrollAction } from '@/components/EnrollAction';
import { page, publicCampaign, volunteer } from './support/data';
import { freezeClock, renderApp, signInAs, TODAY, wait } from './support/render';

const user = userEvent.setup();
const enroll = jest.mocked(services.enroll);
const onEnrollFailed = jest.fn();
const button = (name: string) => screen.getByRole('button', { name });
const show = (changes: Partial<PublicCampaign> = {}, props: Partial<ComponentProps<typeof EnrollAction>> = {}) =>
  renderApp(<EnrollAction campaign={publicCampaign(changes)} registered={false} onEnrollFailed={onEnrollFailed} {...props} />);
const noEnroll = () => expect(screen.queryByRole('button', { name: 'Inscrever-me' })).not.toBeOnTheScreen();

beforeEach(() => {
  freezeClock();
  signInAs(volunteer);
  enroll.mockReset();
  jest.mocked(services.listCampaigns).mockResolvedValue(page([]));
});

describe('quem já está inscrito', () => {
  it.each([
    ['antes de começar', {}],
    ['depois de começar', { hasStarted: true }],
    ['com a limpeza lotada', { registrationsCount: 40 }],
  ])('abre o seu QR %s', async (_name, changes) => {
    await show(changes, { registered: true });
    await user.press(button('O meu QR'));
    expect(navigation.push).toHaveBeenCalledWith({ pathname: '/presence', params: { campaign: 'c1', mode: 'show' } });
    noEnroll();
  });
});

describe('inscrições fechadas', () => {
  it.each<[string, Partial<PublicCampaign>]>([
    ['Esta limpeza já começou.', { hasStarted: true }],
    // Sem rede, conta a hora do telemóvel (10:00).
    ['Esta limpeza já começou.', { startDate: TODAY, endDate: TODAY, meetingTime: '10:00' }],
    ['Esta limpeza está lotada.', { registrationsCount: 40 }],
    ['Esta limpeza está lotada.', { registrationsCount: 41 }],
    ['As inscrições estão fechadas.', { editStatus: 'encerrada_inscricoes' }],
    ['As inscrições estão fechadas.', { editStatus: 'cancelada' }],
  ])('%s %j', async (reason, changes) => {
    await show(changes);
    expect(screen.getByText(reason)).toBeOnTheScreen();
    noEnroll();
    await user.press(button('Ver outras limpezas'));
    expect(navigation.dismissTo).toHaveBeenCalledWith({ pathname: '/', params: { view: 'list' } });
  });

  it('uma limpeza planeada já aceita inscrições', async () => {
    await show({ editStatus: 'planeada' });
    expect(button('Inscrever-me')).toBeEnabled();
  });

  it('hoje, mas ainda antes da hora, continua aberta', async () => {
    await show({ startDate: TODAY, endDate: TODAY, meetingTime: '10:01' });
    expect(button('Inscrever-me')).toBeEnabled();
  });

  it('sem limite de vagas, nunca fica lotada', async () => {
    await show({ vacancies: null, registrationsCount: 5_000 });
    expect(button('Inscrever-me')).toBeEnabled();
  });
});

it('um visitante vai criar conta para esta campanha', async () => {
  signInAs(null);
  await show();
  await user.press(button('Inscrever-me'));
  expect(navigation.push).toHaveBeenCalledWith({ pathname: '/register', params: { campaign: 'c1' } });
  expect(enroll).not.toHaveBeenCalled();
});

describe('idade', () => {
  it('sem data de nascimento, pede para completar o perfil', async () => {
    signInAs({ ...volunteer, birthDate: null });
    await show();
    expect(screen.getByText('Indica a tua data de nascimento no perfil para te inscreveres.')).toBeOnTheScreen();
    noEnroll();
    await user.press(button('Completar perfil'));
    expect(navigation.push).toHaveBeenCalledWith('/profile/edit');
  });

  it('na véspera dos 16 anos ainda não pode', async () => {
    signInAs({ ...volunteer, birthDate: '2011-03-11' });
    await show();
    expect(screen.getByText('Precisas de ter pelo menos 16 anos para te inscreveres.')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });

  it('no dia em que faz 16 anos já pode', async () => {
    signInAs({ ...volunteer, birthDate: '2011-03-10' });
    await show();
    expect(button('Inscrever-me')).toBeEnabled();
  });
});

describe('inscrever', () => {
  it('fica à espera, sem repetir o pedido, e abre o QR no fim', async () => {
    let finish!: () => void;
    enroll.mockReturnValue(new Promise((resolve) => (finish = () => resolve(undefined as never))));
    await show();
    await user.press(button('Inscrever-me'));
    await wait();
    expect(button('Inscrever-me')).toBeBusy();
    await user.press(button('Inscrever-me'));
    expect(navigation.push).not.toHaveBeenCalled();
    await act(async () => finish());
    await wait();
    expect(enroll).toHaveBeenCalledTimes(1);
    expect(enroll.mock.calls[0][0]).toBe('c1');
    expect(navigation.push).toHaveBeenCalledWith({ pathname: '/presence', params: { campaign: 'c1', mode: 'show', fresh: '1' } });
    expect(onEnrollFailed).not.toHaveBeenCalled();
  });

  it('sem ligação, explica e deixa tentar outra vez', async () => {
    enroll.mockRejectedValueOnce(new ApiError(0, NETWORK_ERROR_MESSAGE)).mockResolvedValueOnce(undefined as never);
    await show();
    await user.press(button('Inscrever-me'));
    await wait();
    expect(screen.getByText('Não foi possível inscrever-te. Verifica a ligação.')).toBeOnTheScreen();
    expect(onEnrollFailed).toHaveBeenCalledTimes(1);
    expect(navigation.push).not.toHaveBeenCalled();
    await user.press(button('Tentar outra vez'));
    await wait();
    expect(screen.queryByText(/Não foi possível/)).not.toBeOnTheScreen();
    expect(navigation.push).toHaveBeenCalledTimes(1);
  });

  it('mostra o motivo dado pela API', async () => {
    enroll.mockRejectedValueOnce(new ApiError(403, 'Account blocked'));
    await show();
    await user.press(button('Inscrever-me'));
    await wait();
    expect(screen.getByText('A tua conta está bloqueada.')).toBeOnTheScreen();
  });

  it('vindo do registo com a inscrição falhada, diz que a conta ficou criada', async () => {
    await show({}, { failedAfterSignUp: true });
    expect(screen.getByText('Não foi possível inscrever-te. A tua conta já está criada.')).toBeOnTheScreen();
    expect(button('Tentar outra vez')).toBeEnabled();
  });
});
