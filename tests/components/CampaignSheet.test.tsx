import './support/mocks';
import { navigation } from './support/router';
import { act, screen, userEvent } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { BackHandler } from 'react-native';
import { ApiError, NETWORK_ERROR_MESSAGE } from '@/api/client';
import * as services from '@/api/services';
import type { PublicCampaign } from '@/api/types';
import { CampaignSheet } from '@/components/CampaignSheet';
import { organizer, pin, publicCampaign, volunteer } from './support/data';
import { drag } from './support/gestures';
import { freezeClock, renderApp, signInAs, wait } from './support/render';

const user = userEvent.setup();
const getCampaign = jest.mocked(services.getPublicCampaign);
const onClose = jest.fn();
const onOpenCampaign = jest.fn();
const button = (name: string) => screen.getByRole('button', { name });
const title = () => screen.getByRole('header', { name: 'Limpeza de março' });
const isHalf = () => expect(button('Ver mais')).toBeOnTheScreen();
const isExpanded = () => expect(button('Ver menos')).toBeOnTheScreen();

const sheet = (props: Partial<ComponentProps<typeof CampaignSheet>> = {}) => (
  <CampaignSheet pin={pin()} campaignId="c1" registered={false} onOpenCampaign={onOpenCampaign} onClose={onClose} {...props} />
);
async function show(props?: Partial<ComponentProps<typeof CampaignSheet>>) {
  const view = await renderApp(sheet(props));
  await wait();
  return view;
}

beforeEach(() => {
  freezeClock();
  signInAs(volunteer);
  getCampaign.mockReset().mockResolvedValue(publicCampaign());
});

it('a meio, mostra o essencial e o botão de inscrição', async () => {
  await show();
  expect(getCampaign).toHaveBeenCalledWith('c1');
  expect(title()).toBeOnTheScreen();
  expect(screen.getByText('Organizada por Mar Limpo')).toBeOnTheScreen();
  expect(screen.getByText('28 de 40 inscritos')).toBeOnTheScreen();
  expect(screen.getByText('12 vagas')).toBeOnTheScreen();
  expect(screen.getByText('Sábado, 20 de março')).toBeOnTheScreen();
  expect(screen.getByText('09:30 às 12:30')).toBeOnTheScreen();
  expect(button('Inscrever-me')).toBeEnabled();
  expect(screen.queryByText('Vamos limpar o areal.')).not.toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Fechar' })).not.toBeOnTheScreen();
});

it('"Ver mais" abre tudo e "Ver menos" volta a meio', async () => {
  await show();
  await user.press(button('Ver mais'));
  isExpanded();
  expect(screen.getByText('Vamos limpar o areal.')).toBeOnTheScreen();
  expect(screen.getByText('Leva luvas e água')).toBeOnTheScreen();
  await user.press(button('Ver menos'));
  isHalf();
  expect(screen.queryByText('Vamos limpar o areal.')).not.toBeOnTheScreen();
});

it('não repete a descrição quando é igual ao ponto de encontro', async () => {
  getCampaign.mockResolvedValue(publicCampaign({ description: 'Junto à Anémona' }));
  await show();
  await user.press(button('Ver mais'));
  expect(screen.queryByText('Sobre a campanha')).not.toBeOnTheScreen();
});

it('aberta, o X fecha', async () => {
  await show();
  await user.press(button('Ver mais'));
  await user.press(button('Fechar'));
  expect(onClose).toHaveBeenCalledTimes(1);
});

describe('arrastar', () => {
  it('para cima abre', async () => {
    await show();
    await drag(title(), { dy: -100 });
    isExpanded();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('para baixo, a meio, fecha', async () => {
    await show();
    await drag(screen.getByText('28 de 40 inscritos'), { dy: 100 });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('para baixo, aberta, volta primeiro a meio', async () => {
    await show();
    await user.press(button('Ver mais'));
    await drag(title(), { dy: 100 });
    isHalf();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('largada quase no fundo fecha, mesmo que estivesse aberta', async () => {
    await show();
    await user.press(button('Ver mais'));
    await drag(title(), { dy: 1_200 });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it.each([40, -40])('um arrasto curto (%d) não muda nada', async (dy) => {
    await show();
    await drag(title(), { dy });
    isHalf();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('se a limpeza carregar a meio do arrasto, o gesto continua', async () => {
    let answer!: (campaign: PublicCampaign) => void;
    getCampaign.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await show();
    await drag(button('Ver mais'), {
      dy: 100,
      midway: async () => {
        await act(async () => answer(publicCampaign()));
        await wait();
      },
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

it('o botão de voltar do Android fecha a folha', async () => {
  const listen = jest.spyOn(BackHandler, 'addEventListener');
  await show();
  const handled = listen.mock.calls.map(([, back]) => (back as () => boolean)());
  expect(handled).toEqual([true]);
  expect(onClose).toHaveBeenCalledTimes(1);
  listen.mockRestore();
});

it('sem ligação, explica e deixa tentar outra vez', async () => {
  getCampaign.mockRejectedValueOnce(new ApiError(0, NETWORK_ERROR_MESSAGE));
  await show();
  expect(screen.getByText('Sem ligação')).toBeOnTheScreen();
  await user.press(button('Tentar outra vez'));
  await wait();
  expect(title()).toBeOnTheScreen();
  expect(screen.queryByText('Sem ligação')).not.toBeOnTheScreen();
});

it('mostra as outras limpezas da mesma praia', async () => {
  await show({ pin: pin({ campaignsCount: 2, otherCampaigns: [{ campaignId: 'c2', title: 'Limpeza de abril', startDate: '2027-04-03', meetingTime: '10:00' }] }) });
  await user.press(button('Ver mais'));
  expect(button('Limpeza de abril')).toHaveTextContent(/Também nesta praia, Sáb, 3 abr/);
  await user.press(button('Limpeza de abril'));
  expect(onOpenCampaign).toHaveBeenCalledWith('c2');
});

it('quem está inscrito tem o QR e a página da campanha', async () => {
  await show({ registered: true });
  expect(button('O meu QR')).toBeOnTheScreen();
  await user.press(button('Ver mais'));
  await user.press(button('Página da campanha'));
  expect(navigation.push).toHaveBeenCalledWith('/campaign/c1');
});

it('quem organiza gere a campanha em vez de se inscrever', async () => {
  signInAs(organizer);
  await show();
  expect(screen.queryByRole('button', { name: 'Inscrever-me' })).not.toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Criar limpeza aqui' })).not.toBeOnTheScreen();
  await user.press(button('Ver a campanha'));
  expect(navigation.push).toHaveBeenCalledWith('/campaign/c1');
  await user.press(button('Ver mais'));
  await user.press(button('Criar limpeza aqui'));
  expect(navigation.push).toHaveBeenLastCalledWith({ pathname: '/campaign/new', params: { beach: 'p1' } });
});

it('se a última vaga for ocupada entretanto, passa a lotada', async () => {
  jest.mocked(services.enroll).mockRejectedValueOnce(new ApiError(409, 'Já não há vagas.'));
  await show();
  getCampaign.mockResolvedValue(publicCampaign({ registrationsCount: 40 }));
  await user.press(button('Inscrever-me'));
  await wait();
  expect(screen.getByText('Esta limpeza está lotada.')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Tentar outra vez' })).not.toBeOnTheScreen();
});
