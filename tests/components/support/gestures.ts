import { act, fireEvent } from '@testing-library/react-native';
import type { TestInstance } from 'test-renderer';

type Handler = (event: object) => unknown;

export function closest(from: TestInstance, matches: (element: TestInstance) => boolean): TestInstance {
  for (let element: TestInstance | null = from; element; element = element.parent) if (matches(element)) return element;
  throw new Error('Nenhum elemento à volta corresponde');
}

// A lista que desliza à volta deste elemento.
export const scrollerOf = (from: TestInstance) => closest(from, (e) => typeof e.props.onScroll === 'function');

// O botão (ou gesto) de voltar do Android, com o painel à volta deste elemento aberto.
export const pressAndroidBack = (from: TestInstance) => fireEvent(closest(from, (e) => e.type === 'Modal'), 'requestClose');

type Drag = {
  dx?: number;
  dy?: number;
  // Duração do gesto: curta é um gesto rápido.
  ms?: number;
  // Corre a meio do gesto, com o dedo no ecrã.
  midway?: () => Promise<void>;
};

const START = { x: 200, y: 200 };
// O que o dedo anda antes de o gesto ser reconhecido; não conta para a distância.
const SLOP = 10;
const STEPS = 4;

// Um dedo que arrasta a partir de `from`, pela ordem de eventos do React Native: quem está mais dentro decide primeiro
// se fica com o gesto. Devolve false se ninguém o quis.
export async function drag(from: TestInstance, { dx = 0, dy = 0, ms = 800, midway }: Drag): Promise<boolean> {
  const path: TestInstance[] = [];
  for (let element: TestInstance | null = from; element; element = element.parent) path.push(element);
  const touch = { touchActive: true, startPageX: START.x, startPageY: START.y, startTimeStamp: 1000, currentPageX: START.x, currentPageY: START.y, currentTimeStamp: 1000, previousPageX: START.x, previousPageY: START.y, previousTimeStamp: 1000 };
  const history = { touchBank: [touch], numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: 1000 };
  const event = () => ({ nativeEvent: { touches: history.numberActiveTouches ? [touch] : [], changedTouches: [touch] }, touchHistory: history, persist: () => {} });
  const call = (element: TestInstance, name: string) => (element.props[name] as Handler | undefined)?.(event());
  const move = (x: number, y: number, elapsed: number) => {
    Object.assign(touch, { previousPageX: touch.currentPageX, previousPageY: touch.currentPageY, previousTimeStamp: touch.currentTimeStamp });
    Object.assign(touch, { currentPageX: x, currentPageY: y, currentTimeStamp: touch.currentTimeStamp + elapsed });
    history.mostRecentTimeStamp = touch.currentTimeStamp;
  };

  const length = Math.hypot(dx, dy);
  const grab = { x: START.x + (dx / length) * SLOP, y: START.y + (dy / length) * SLOP };
  let owner: TestInstance | undefined;
  await act(async () => {
    [...path].reverse().forEach((element) => call(element, 'onStartShouldSetResponderCapture'));
    move(grab.x, grab.y, ms / STEPS);
    [...path].reverse().forEach((element) => call(element, 'onMoveShouldSetResponderCapture'));
    owner = path.find((element) => call(element, 'onMoveShouldSetResponder') === true);
    if (owner) call(owner, 'onResponderGrant');
  });
  if (!owner) return false;
  const caught = owner;
  for (let step = 1; step <= STEPS; step++) {
    if (step === STEPS / 2 + 1) await midway?.();
    await act(async () => {
      move(grab.x + (dx * step) / STEPS, grab.y + (dy * step) / STEPS, ms / STEPS);
      call(caught, 'onResponderMove');
    });
  }
  await act(async () => {
    history.numberActiveTouches = 0;
    touch.touchActive = false;
    call(caught, 'onResponderRelease');
  });
  return true;
}
