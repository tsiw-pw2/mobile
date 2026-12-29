import './support/mocks';
import { navigation } from './support/router';
import { act, fireEvent, screen, userEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { ApiError, NETWORK_ERROR_MESSAGE } from '@/api/client';
import type { Beach, BeachDraft } from '@/api/types';
import { BeachForm } from '@/components/BeachForm';
import { municipalitiesOf } from '@/lib/municipalities';
import { beach } from './support/data';
import { freezeClock, renderApp, wait } from './support/render';

const SLIDE = 300;
const user = userEvent.setup();
const onSubmit = jest.fn<Promise<void>, [BeachDraft]>();

const show = (initial?: Beach) =>
  renderApp(
    <BeachForm title="Nova praia" beach={initial} submitLabel="Guardar" doneLabel="Praia guardada" onSubmit={onSubmit}>
      {(busy) => <Text>{busy ? 'Ocupado' : 'Livre'}</Text>}
    </BeachForm>,
  );

const field = (name: string) => screen.getByRole('button', { name });
async function choose(current: string, option: string) {
  await user.press(field(current));
  await user.press(screen.getByRole('radio', { name: option }));
  await wait(SLIDE);
}
async function save() {
  await fireEvent.press(field('Guardar'));
  await wait();
}

beforeEach(() => {
  freezeClock();
  onSubmit.mockReset().mockResolvedValue();
});

describe('distrito e concelho', () => {
  it('o concelho só abre depois de escolher o distrito', async () => {
    await show();
    expect(field('Concelho: por escolher')).toBeDisabled();
    expect(field('Concelho: por escolher')).toHaveTextContent('Escolhe primeiro o distrito');
    await user.press(field('Concelho: por escolher'));
    expect(screen.queryByRole('radio')).not.toBeOnTheScreen();

    await choose('Distrito: por escolher', 'Faro');
    expect(field('Concelho: por escolher')).toBeEnabled();
    expect(field('Concelho: por escolher')).toHaveTextContent('Escolher concelho');
    await user.press(field('Concelho: por escolher'));
    expect(screen.getAllByRole('radio')).toHaveLength(municipalitiesOf('faro').length);
    expect(screen.queryByRole('radio', { name: 'Matosinhos' })).not.toBeOnTheScreen();
  });

  it('mudar de distrito limpa o concelho', async () => {
    await show(beach());
    expect(field('Concelho: Matosinhos')).toBeOnTheScreen();
    await choose('Distrito: Porto', 'Faro');
    expect(field('Concelho: por escolher')).toBeEnabled();
    await save();
    expect(screen.getByText('Escolhe o concelho.')).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('escolher o mesmo distrito mantém o concelho', async () => {
    await show(beach());
    await choose('Distrito: Porto', 'Porto');
    expect(field('Concelho: Matosinhos')).toBeOnTheScreen();
  });

  it('uma praia antiga mantém um concelho que não está na lista', async () => {
    await show(beach({ municipality: 'Leça da Palmeira' }));
    await user.press(field('Concelho: Leça da Palmeira'));
    expect(screen.getAllByRole('radio')).toHaveLength(municipalitiesOf('porto').length + 1);
    expect(screen.getByRole('radio', { name: 'Leça da Palmeira' })).toBeChecked();
    await user.press(screen.getAllByRole('button', { name: 'Fechar' })[1]);
    await wait(SLIDE);
    await save();
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ municipality: 'Leça da Palmeira', district: 'porto' }));
  });
});

describe('validação', () => {
  it('diz o que falta em cada campo', async () => {
    await show();
    await save();
    for (const message of ['Indica o nome da praia.', 'Escolhe o distrito.', 'Escolhe o concelho.', 'Indica a latitude.', 'Indica a longitude.']) {
      expect(screen.getByText(message)).toBeOnTheScreen();
    }
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each([
    ['Latitude', '95', 'Latitude inválida.'],
    ['Latitude', 'norte', 'Latitude inválida.'],
    ['Longitude', '-181', 'Longitude inválida.'],
  ])('recusa %s "%s"', async (label, value, message) => {
    await show(beach());
    await user.clear(screen.getByLabelText(label));
    await user.type(screen.getByLabelText(label), value);
    await save();
    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('localização', () => {
  it('um toque no mapa preenche as coordenadas', async () => {
    await show();
    expect(screen.queryByTestId('marcador')).not.toBeOnTheScreen();
    await fireEvent(screen.getByTestId('mapa'), 'press', { nativeEvent: { coordinate: { latitude: 41.12345678, longitude: -8.5 } } });
    expect(screen.getByLabelText('Latitude')).toHaveDisplayValue('41.123457');
    expect(screen.getByLabelText('Longitude')).toHaveDisplayValue('-8.500000');
    expect(screen.getByTestId('marcador')).toBeOnTheScreen();
  });

  it('aceita vírgula nas coordenadas', async () => {
    await show(beach());
    await user.clear(screen.getByLabelText('Latitude'));
    await user.type(screen.getByLabelText('Latitude'), '41,5');
    await save();
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ latitude: 41.5, longitude: -8.6917 }));
  });
});

describe('guardar', () => {
  it('cria uma praia do princípio ao fim', async () => {
    await show();
    await user.type(screen.getByLabelText('Nome'), '  Praia Azul ');
    await choose('Distrito: por escolher', 'Porto');
    await choose('Concelho: por escolher', 'Matosinhos');
    await user.type(screen.getByLabelText('Latitude'), '41.2');
    await user.type(screen.getByLabelText('Longitude'), '-8.7');
    await save();
    expect(onSubmit).toHaveBeenCalledWith({ name: 'Praia Azul', district: 'porto', municipality: 'Matosinhos', latitude: 41.2, longitude: -8.7 });
  });

  it('confirma no botão e só depois volta atrás', async () => {
    let finish!: () => void;
    onSubmit.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await show(beach());
    expect(screen.getByText('Livre')).toBeOnTheScreen();
    await save();
    expect(field('Guardar')).toBeBusy();
    expect(screen.getByText('Ocupado')).toBeOnTheScreen();
    await user.press(field('Guardar'));
    await act(async () => finish());
    await wait();
    expect(field('Praia guardada')).toBeDisabled();
    expect(screen.getByText('Ocupado')).toBeOnTheScreen();
    expect(navigation.back).not.toHaveBeenCalled();
    await wait(1_000);
    expect(navigation.back).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['Invalid latitude', 'Latitude inválida.', 'Latitude'],
    ['Name or municipality too long', 'O nome ou o concelho é demasiado longo.', 'Nome'],
  ])('mostra "%s" junto do campo certo', async (sent, message, label) => {
    onSubmit.mockRejectedValue(new ApiError(400, sent));
    await show(beach());
    await save();
    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(screen.getByLabelText(label)).toHaveProp('accessibilityHint', message);
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
    expect(field('Guardar')).toBeEnabled();
  });

  it('sem ligação, avisa por cima do botão e deixa tentar outra vez', async () => {
    onSubmit.mockRejectedValueOnce(new ApiError(0, NETWORK_ERROR_MESSAGE));
    await show(beach());
    await save();
    expect(screen.getByRole('alert')).toHaveTextContent(NETWORK_ERROR_MESSAGE);
    expect(screen.getByLabelText('Nome')).toHaveDisplayValue('Praia de Matosinhos');
    await save();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
    expect(field('Praia guardada')).toBeOnTheScreen();
  });
});
