import './support/mocks';
import { act, fireEvent, screen, userEvent } from '@testing-library/react-native';
import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';
import { ApiError } from '@/api/client';
import { useTray } from '@/components/Tray';
import { drag, pressAndroidBack, scrollerOf } from './support/gestures';
import { freezeClock, renderApp, wait } from './support/render';

type Tray = ReturnType<typeof useTray>;

let tray: Tray;
const grab = (value: Tray) => {
  tray = value;
};
function Page({ onReady }: { onReady: (tray: Tray) => void }) {
  const value = useTray();
  useEffect(() => onReady(value), [value, onReady]);
  return null;
}

// Tempo de sobra para o painel descer.
const SLIDE = 300;
const user = userEvent.setup();
const button = (name: string) => screen.getByRole('button', { name });
const outside = () => screen.getAllByRole('button', { name: 'Fechar' })[0];
const isClosed = () => expect(screen.queryByRole('button')).not.toBeOnTheScreen();

beforeEach(async () => {
  freezeClock();
  await renderApp(<Page onReady={grab} />);
});

// Abre a pergunta e guarda a resposta quando chegar.
async function ask(options: Partial<Parameters<Tray['ask']>[0]> = {}) {
  const answered = jest.fn();
  await act(async () => void tray.ask({ title: 'Eliminar a praia?', message: 'Não se pode desfazer.', confirmLabel: 'Eliminar', ...options }).then(answered));
  return answered;
}

// Uma ação que só acaba quando o teste mandar.
function pending<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { run: jest.fn(() => promise), resolve: (value: T) => act(async () => resolve(value)), reject: (e: unknown) => act(async () => reject(e)) };
}

describe('perguntar', () => {
  it('mostra a pergunta, a explicação e os dois botões', async () => {
    await ask();
    expect(screen.getByRole('header', { name: 'Eliminar a praia?' })).toBeOnTheScreen();
    expect(screen.getByText('Não se pode desfazer.')).toBeOnTheScreen();
    expect(button('Eliminar')).toBeEnabled();
    expect(button('Voltar')).toBeEnabled();
  });

  it('usa o texto próprio do botão que fecha', async () => {
    await ask({ cancelLabel: 'Ficar' });
    expect(button('Ficar')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Voltar' })).not.toBeOnTheScreen();
  });

  it('confirmar responde sim, depois de o painel descer', async () => {
    const answered = await ask();
    await fireEvent.press(button('Eliminar'));
    expect(answered).not.toHaveBeenCalled();
    await wait(SLIDE);
    expect(answered).toHaveBeenCalledWith(true);
    isClosed();
  });

  it.each([
    ['o botão Voltar', () => user.press(button('Voltar'))],
    ['um toque fora do painel', () => user.press(outside())],
    ['o botão de voltar do Android', () => pressAndroidBack(screen.getByRole('header'))],
    ['arrastar para baixo', () => drag(screen.getByText('Não se pode desfazer.'), { dy: 120 })],
    ['um gesto curto mas rápido', () => drag(screen.getByText('Não se pode desfazer.'), { dy: 40, ms: 40 })],
  ])('%s responde não', async (_name, leave) => {
    const answered = await ask();
    await leave();
    await wait(SLIDE);
    expect(answered).toHaveBeenCalledTimes(1);
    expect(answered).toHaveBeenCalledWith(false);
    isClosed();
  });

  it.each([
    ['um gesto curto e lento', { dy: 50 }],
    ['arrastar para cima', { dy: -120 }],
    ['arrastar para o lado', { dx: 150, dy: 20 }],
  ])('%s não fecha', async (_name, gesture) => {
    const answered = await ask();
    await drag(screen.getByText('Não se pode desfazer.'), gesture);
    await wait(SLIDE);
    expect(answered).not.toHaveBeenCalled();
    expect(button('Eliminar')).toBeEnabled();
  });

  it('a segunda opção responde não e corre a sua ação', async () => {
    const onPress = jest.fn();
    const answered = await ask({ other: { label: 'Só arquivar', onPress } });
    await user.press(button('Só arquivar'));
    await wait(SLIDE);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(answered).toHaveBeenCalledWith(false);
  });

  it('uma pergunta nova dá a anterior como cancelada', async () => {
    const first = await ask();
    const second = await ask({ title: 'Terminar sessão?', confirmLabel: 'Terminar' });
    expect(first).toHaveBeenCalledWith(false);
    expect(screen.queryByText('Eliminar a praia?')).not.toBeOnTheScreen();
    await user.press(button('Terminar'));
    await wait(SLIDE);
    expect(second).toHaveBeenCalledWith(true);
  });

  it('um toque fora logo a seguir a confirmar não desfaz a resposta', async () => {
    const answered = await ask();
    await fireEvent.press(button('Eliminar'));
    await wait(100);
    await fireEvent.press(outside());
    await wait(SLIDE);
    expect(answered).toHaveBeenCalledWith(true);
  });
});

describe('perguntar e fazer', () => {
  // BUG: Tray.tsx, `confirm` — ao contrário de `dismiss`, não repara que o painel já está a descer.
  it('confirmar logo a seguir a desistir não corre a ação', async () => {
    const run = jest.fn(async () => ({ title: 'Praia eliminada' }));
    const answered = await ask({ run });
    await fireEvent.press(button('Voltar'));
    await wait(100);
    await fireEvent.press(button('Eliminar'));
    await wait(1_000 + SLIDE);
    expect(run).not.toHaveBeenCalled();
    expect(answered).toHaveBeenCalledWith(false);
  });

  it('enquanto corre, não se fecha de maneira nenhuma', async () => {
    const action = pending<{ title: string }>();
    const answered = await ask({ run: action.run });
    await fireEvent.press(button('Eliminar'));
    expect(button('Eliminar')).toBeBusy();
    expect(button('Eliminar')).toBeDisabled();
    expect(button('Voltar')).toBeDisabled();

    await user.press(outside());
    await user.press(button('Voltar'));
    await user.press(button('Eliminar'));
    await pressAndroidBack(screen.getByRole('header'));
    expect(await drag(screen.getByText('Não se pode desfazer.'), { dy: 300 })).toBe(false);
    await wait(5_000);
    expect(screen.getByText('Eliminar a praia?')).toBeOnTheScreen();
    expect(answered).not.toHaveBeenCalled();
    expect(action.run).toHaveBeenCalledTimes(1);
  });

  it('a confirmação aparece no botão e o painel fecha sozinho com sim', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    const action = pending<{ title: string }>();
    const answered = await ask({ run: action.run });
    await fireEvent.press(button('Eliminar'));
    await action.resolve({ title: 'Praia eliminada' });
    expect(button('Praia eliminada')).toBeDisabled();
    expect(button('Praia eliminada')).not.toBeBusy();
    expect(screen.getByText('Eliminar a praia?')).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith('Praia eliminada');
    expect(answered).not.toHaveBeenCalled();
    await wait(1_000 + SLIDE);
    expect(answered).toHaveBeenCalledWith(true);
    isClosed();
  });

  it('fechar antes do tempo, já com a confirmação à vista, responde sim', async () => {
    const answered = await ask({ run: async () => ({ title: 'Praia eliminada' }) });
    await fireEvent.press(button('Eliminar'));
    await fireEvent.press(outside());
    await wait(SLIDE);
    expect(answered).toHaveBeenCalledWith(true);
  });

  it('com mais texto para ler, mostra o painel de sucesso', async () => {
    const answered = await ask({ run: async () => ({ title: 'Pedido enviado', message: 'Respondemos em dois dias.' }) });
    await fireEvent.press(button('Eliminar'));
    expect(screen.getByText('Pedido enviado')).toBeOnTheScreen();
    expect(screen.getByText('Respondemos em dois dias.')).toBeOnTheScreen();
    expect(screen.queryByText('Eliminar a praia?')).not.toBeOnTheScreen();
    await wait(1_900 + SLIDE);
    expect(answered).toHaveBeenCalledWith(true);
    isClosed();
  });

  it('sem nada para dizer, fecha logo com sim', async () => {
    const answered = await ask({ run: async () => {} });
    await fireEvent.press(button('Eliminar'));
    await wait(SLIDE);
    expect(answered).toHaveBeenCalledWith(true);
    isClosed();
  });

  it('se falhar, explica no mesmo painel e responde não', async () => {
    const action = pending<void>();
    const answered = await ask({ run: action.run });
    await fireEvent.press(button('Eliminar'));
    await action.reject(new ApiError(409, 'Cannot delete beach while it is referenced'));
    expect(screen.getByText('Não foi possível')).toBeOnTheScreen();
    expect(screen.getByText('Esta praia está a ser usada em campanhas e não pode ser eliminada.')).toBeOnTheScreen();
    await wait(10_000);
    expect(answered).not.toHaveBeenCalled();
    await user.press(screen.getAllByRole('button', { name: 'Fechar' })[1]);
    await wait(SLIDE);
    expect(answered).toHaveBeenCalledWith(false);
    isClosed();
  });

  // BUG: Tray.tsx, `confirm` — acabada a ação, o botão volta a aceitar toques enquanto o painel desce.
  it('um segundo toque enquanto o painel desce não repete a ação', async () => {
    const run = jest.fn(async () => {});
    await ask({ run });
    await fireEvent.press(button('Eliminar'));
    await wait(100);
    await fireEvent.press(button('Eliminar'));
    await wait(SLIDE);
    expect(run).toHaveBeenCalledTimes(1);
  });
});

describe('escolher', () => {
  const choices = [
    { key: 'braga', label: 'Braga' },
    { key: 'porto', label: 'Porto' },
    { key: 'faro', label: 'Faro' },
  ];
  async function choose() {
    const onSelect = jest.fn();
    await act(async () => tray.choose({ title: 'Distrito', choices, selected: 'porto', onSelect }));
    return onSelect;
  }

  it('mostra as opções e assinala a atual', async () => {
    await choose();
    expect(screen.getByText('Distrito')).toBeOnTheScreen();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'Porto' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Braga' })).not.toBeChecked();
  });

  it('escolher aplica e fecha', async () => {
    const onSelect = await choose();
    await user.press(screen.getByRole('radio', { name: 'Faro' }));
    expect(onSelect).toHaveBeenCalledWith('faro');
    await wait(SLIDE);
    expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
  });

  it('fechar no X não escolhe nada', async () => {
    const onSelect = await choose();
    await user.press(screen.getAllByRole('button', { name: 'Fechar' })[1]);
    await wait(SLIDE);
    expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('arrastar a lista só fecha quando ela está no início', async () => {
    await choose();
    const option = screen.getByRole('radio', { name: 'Porto' });
    await user.scrollTo(scrollerOf(option), { y: 80 });
    expect(await drag(option, { dy: 200 })).toBe(false);
    await wait(SLIDE);
    expect(screen.getAllByRole('radio')).toHaveLength(3);

    await user.scrollTo(scrollerOf(option), { y: 0 });
    expect(await drag(option, { dy: 200 })).toBe(true);
    await wait(SLIDE);
    expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
  });

  it('com a lista a meio, arrastar pelo título fecha', async () => {
    await choose();
    await user.scrollTo(scrollerOf(screen.getByRole('radio', { name: 'Porto' })), { y: 80 });
    await drag(screen.getByText('Distrito'), { dy: 200 });
    await wait(SLIDE);
    expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
  });
});

describe('avisos', () => {
  it('o sucesso fecha sozinho e avisa quem o abriu', async () => {
    const closed = jest.fn();
    await act(async () => void tray.success({ title: 'Conta criada', message: 'Bem-vinda.' }).then(closed));
    expect(screen.getByText('Conta criada')).toBeOnTheScreen();
    await wait(1_000);
    expect(closed).not.toHaveBeenCalled();
    await wait(900 + SLIDE);
    expect(closed).toHaveBeenCalledTimes(1);
    isClosed();
  });

  it('o erro fica até ser fechado e é lido em voz alta', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await act(async () => tray.error(new ApiError(403, 'Forbidden')));
    expect(announce).toHaveBeenCalledWith('Não foi possível. Não tens permissão para esta ação.');
    await wait(60_000);
    expect(screen.getByText('Não tens permissão para esta ação.')).toBeOnTheScreen();
    await user.press(screen.getAllByRole('button', { name: 'Fechar' })[1]);
    await wait(SLIDE);
    isClosed();
  });

  it('um erro técnico nunca aparece tal como veio', async () => {
    await act(async () => tray.error(new TypeError("Cannot read properties of undefined (reading 'id')")));
    expect(screen.getByText('Ocorreu um erro. Tenta outra vez.')).toBeOnTheScreen();
    expect(screen.queryByText(/Cannot read/)).not.toBeOnTheScreen();
  });

  it('o aviso com texto próprio avisa quando é fechado', async () => {
    const closed = jest.fn();
    await act(async () => void tray.warn({ title: 'A sessão terminou', message: 'Entra outra vez.' }).then(closed));
    expect(screen.getByText('A sessão terminou')).toBeOnTheScreen();
    await user.press(screen.getAllByRole('button', { name: 'Fechar' })[1]);
    await wait(SLIDE);
    expect(closed).toHaveBeenCalledTimes(1);
  });
});
