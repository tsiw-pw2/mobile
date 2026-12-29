import './support/mocks';
import { screen, userEvent } from '@testing-library/react-native';
import { EnrolledProgress } from '@/components/CampaignInfo';
import { Avatar, Button } from '@/components/ui';
import { API_URL } from '@/lib/config';
import { freezeClock, renderApp } from './support/render';

const user = userEvent.setup();
const onPress = jest.fn();
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => void freezeClock());

describe('botão', () => {
  it('responde ao toque', async () => {
    await renderApp(<Button title="Guardar" onPress={onPress} />);
    expect(button('Guardar')).toBeEnabled();
    await user.press(button('Guardar'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('a carregar, fica ocupado e não aceita toques', async () => {
    await renderApp(<Button title="Guardar" onPress={onPress} loading />);
    expect(button('Guardar')).toBeBusy();
    expect(button('Guardar')).toBeDisabled();
    await user.press(button('Guardar'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it.each([true, false])('com a confirmação, mostra o texto dela (ainda a carregar: %s)', async (loading) => {
    await renderApp(<Button title="Guardar" onPress={onPress} loading={loading} done="Guardado" />);
    expect(button('Guardado')).toHaveTextContent(/Guardado$/);
    expect(button('Guardado')).toBeDisabled();
    expect(button('Guardado')).not.toBeBusy();
    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeOnTheScreen();
    await user.press(button('Guardado'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('desativado, não aceita toques', async () => {
    await renderApp(<Button title="Guardar" onPress={onPress} disabled />);
    expect(button('Guardar')).toBeDisabled();
    expect(button('Guardar')).not.toBeBusy();
    await user.press(button('Guardar'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('avatar', () => {
  const hidden = { includeHiddenElements: true };
  it.each([
    ['Inês Moura', 'IM'],
    ['Ana Maria da Silva Costa', 'AC'],
    ['ângela', 'Â'],
    ['  rui   costa ', 'RC'],
    ['', '?'],
  ])('de "%s" mostra %s', async (name, initials) => {
    await renderApp(<Avatar name={name} />);
    expect(screen.getByText(initials, hidden)).toBeOnTheScreen();
  });

  it('não é lido: o nome está sempre ao lado', async () => {
    await renderApp(<Avatar name="Inês Moura" />);
    expect(screen.queryByText('IM')).not.toBeOnTheScreen();
  });

  it.each([
    ['guardada na API', '/uploads/ines.jpg', `${API_URL}/uploads/ines.jpg`],
    ['guardada fora', 'https://fotos.exemplo.pt/ines.jpg', 'https://fotos.exemplo.pt/ines.jpg'],
  ])('com fotografia %s, mostra-a em vez das iniciais', async (_name, url, uri) => {
    await renderApp(<Avatar name="Inês Moura" url={url} />);
    expect(screen.queryByText('IM', hidden)).not.toBeOnTheScreen();
    const [photo] = screen.container.queryAll((e) => e.type === 'Image');
    expect(photo).toHaveProp('source', { uri });
  });
});

describe('inscritos e vagas', () => {
  const places = (vacancies: number | null, registrationsCount: number, hasStarted = false) => renderApp(<EnrolledProgress campaign={{ vacancies, registrationsCount, hasStarted }} />);

  it.each([
    [40, 28, '28 de 40 inscritos', '12 vagas'],
    [40, 34, '34 de 40 inscritos', '6 vagas'],
    [40, 35, '35 de 40 inscritos', 'Últimas 5 vagas'],
    [40, 39, '39 de 40 inscritos', 'Última vaga'],
    [40, 40, '40 de 40 inscritos', 'Lotada'],
    [40, 42, '42 de 40 inscritos', 'Lotada'],
    [null, 1, '1 inscrito', 'Sem limite de vagas'],
    [null, 0, '0 inscritos', 'Sem limite de vagas'],
  ])('%s vagas e %s inscritos', async (vacancies, count, enrolled, badge) => {
    await places(vacancies, count);
    expect(screen.getByText(enrolled)).toBeOnTheScreen();
    expect(screen.getByText(badge)).toBeOnTheScreen();
  });

  it('depois de começar, já não fala de vagas', async () => {
    await places(40, 28, true);
    expect(screen.getByText('28 de 40 inscritos')).toBeOnTheScreen();
    expect(screen.queryByText(/vaga|começou/)).not.toBeOnTheScreen();
  });
});
