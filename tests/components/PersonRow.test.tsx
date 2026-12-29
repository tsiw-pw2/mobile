import './support/mocks';
import { act, screen, userEvent } from '@testing-library/react-native';
import { ApiError } from '@/api/client';
import * as services from '@/api/services';
import type { Registration } from '@/api/types';
import { PersonRow } from '@/components/PersonRow';
import { registration } from './support/data';
import { freezeClock, renderApp, wait } from './support/render';

const user = userEvent.setup();
const patch = jest.mocked(services.patchRegistration);
const button = (name: string) => screen.getByRole('button', { name });
const show = (changes: Partial<Registration> = {}, manage = false) => renderApp(<PersonRow campaignId="c1" registration={registration(changes)} manage={manage} />);
const press = async (name: string) => {
  await user.press(button(name));
  await wait();
};

beforeEach(() => {
  freezeClock();
  patch.mockReset().mockResolvedValue(undefined as never);
});

it.each<[string, string, Partial<Registration>]>([
  ['À espera da tua confirmação', 'Confirmar', { status: 0 }],
  ['Por chegar', 'Marcar', {}],
  ['Inscrição cancelada', 'Repor', { status: 2 }],
])('%s: o botão é "%s"', async (status, action, changes) => {
  await show(changes);
  expect(screen.getByText('Tomás Pinto')).toBeOnTheScreen();
  expect(screen.getByText(status)).toBeOnTheScreen();
  expect(button(action)).toBeEnabled();
});

it.each<[string, Partial<Registration>, object]>([
  ['Confirmar', { status: 0 }, { status: 1 }],
  ['Repor', { status: 2 }, { status: 1 }],
  ['Marcar', {}, { attendance: true }],
  ['Presente', { attendance: true }, { attendance: false }],
])('"%s" envia a mudança certa', async (action, changes, body) => {
  await show(changes);
  await press(action);
  expect(patch).toHaveBeenCalledTimes(1);
  expect(patch).toHaveBeenCalledWith('c1', 'r7', body);
});

it('enquanto grava, não repete o pedido', async () => {
  let finish!: () => void;
  patch.mockReturnValue(new Promise((resolve) => (finish = () => resolve(undefined as never))));
  await show();
  await press('Marcar');
  expect(button('Marcar')).toBeBusy();
  await press('Marcar');
  expect(patch).toHaveBeenCalledTimes(1);
  await act(async () => finish());
  await wait();
  expect(button('Marcar')).toBeEnabled();
});

it('se falhar, explica porquê', async () => {
  patch.mockRejectedValue(new ApiError(403, 'Forbidden'));
  await show();
  await press('Marcar');
  expect(screen.getByText('Não tens permissão para esta ação.')).toBeOnTheScreen();
});

it.each([
  ['o telefone', '912345678', '912345678'],
  ['o email, sem telefone', null, 'tomas@exemplo.pt'],
])('a gerir, mostra %s', async (_name, phone, shown) => {
  await show({ user: { id: 'u7', name: 'Tomás Pinto', email: 'tomas@exemplo.pt', phone } }, true);
  expect(screen.getByText(shown)).toBeOnTheScreen();
});

it('uma conta apagada aparece como voluntário', async () => {
  await show({ user: null });
  expect(screen.getByText('Voluntário')).toBeOnTheScreen();
});

describe('retirar', () => {
  it('pergunta antes e confirma no botão', async () => {
    await show({}, true);
    await press('Retirar Tomás Pinto');
    expect(screen.getByRole('header', { name: 'Retirar Tomás Pinto?' })).toBeOnTheScreen();
    expect(patch).not.toHaveBeenCalled();
    await press('Retirar');
    expect(patch).toHaveBeenCalledWith('c1', 'r7', { status: 2 });
    expect(button('Inscrição retirada')).toBeOnTheScreen();
  });

  it('desistir não retira ninguém', async () => {
    await show({}, true);
    await press('Retirar Tomás Pinto');
    await press('Voltar');
    await wait(300);
    expect(patch).not.toHaveBeenCalled();
  });

  it.each<[string, Partial<Registration>, boolean]>([
    ['quem não gere', {}, false],
    ['quem já chegou', { attendance: true }, true],
    ['quem já cancelou', { status: 2 }, true],
  ])('não aparece para %s', async (_name, changes, manage) => {
    await show(changes, manage);
    expect(screen.queryByRole('button', { name: /^Retirar/ })).not.toBeOnTheScreen();
  });
});
