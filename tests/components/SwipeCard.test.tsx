import './support/mocks';
import * as Haptics from 'expo-haptics';
import { screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { Text } from 'react-native';
import { SwipeCard } from '@/components/SwipeCard';
import { drag } from './support/gestures';
import { freezeClock, renderApp } from './support/render';

const onSwipe = jest.fn();
const card = (props: Partial<ComponentProps<typeof SwipeCard>> = {}) => (
  <SwipeCard active left={{ label: 'Recusar', icon: 'x' }} right={{ label: 'Aprovar', icon: 'check' }} onSwipe={onSwipe} {...props}>
    <Text>Pedido da Marta</Text>
  </SwipeCard>
);
const content = () => screen.getByText('Pedido da Marta', { includeHiddenElements: true });

beforeEach(() => void freezeClock());

it.each([
  ['para a direita', { dx: 130 }, 'right'],
  ['para a esquerda', { dx: -130 }, 'left'],
  ['depressa para a direita', { dx: 60, ms: 40 }, 'right'],
  ['depressa para a esquerda', { dx: -60, ms: 40 }, 'left'],
])('deslizar %s responde', async (_name, gesture, side) => {
  await renderApp(card());
  await drag(content(), gesture);
  expect(onSwipe).toHaveBeenCalledTimes(1);
  expect(onSwipe).toHaveBeenCalledWith(side);
});

it.each([
  ['um gesto curto e lento', { dx: 80 }],
  ['um toque rápido mas mínimo', { dx: 30, ms: 20 }],
])('%s não responde', async (_name, gesture) => {
  await renderApp(card());
  expect(await drag(content(), gesture)).toBe(true);
  expect(onSwipe).not.toHaveBeenCalled();
});

it.each([
  ['na vertical', { dy: 200 }],
  ['na diagonal', { dx: 150, dy: 140 }],
])('%s, deixa a página deslizar', async (_name, gesture) => {
  await renderApp(card());
  expect(await drag(content(), gesture)).toBe(false);
});

it('vibra uma só vez ao passar o ponto de resposta', async () => {
  await renderApp(card());
  await drag(content(), { dx: 300 });
  expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
});

it('desativado, não se mexe', async () => {
  await renderApp(card({ disabled: true }));
  expect(await drag(content(), { dx: 200 })).toBe(false);
});

it('o cartão de baixo não responde nem é lido', async () => {
  await renderApp(card({ active: false }));
  expect(await drag(content(), { dx: 200 })).toBe(false);
  expect(screen.queryByText('Pedido da Marta')).not.toBeOnTheScreen();
});

it('as marcas "Aprovar" e "Recusar" não são lidas: há botões para isso', async () => {
  await renderApp(card());
  expect(screen.queryByText('Aprovar')).not.toBeOnTheScreen();
  expect(screen.queryByText('Recusar')).not.toBeOnTheScreen();
});

// BUG: SwipeCard.tsx:56 — o PanResponder é criado de novo em cada desenho e perde a distância já andada.
it('se a lista atualizar a meio do gesto, a resposta conta na mesma', async () => {
  const { rerender } = await renderApp(card());
  await drag(content(), { dx: 130, midway: () => rerender(card()) });
  expect(onSwipe).toHaveBeenCalledWith('right');
});
