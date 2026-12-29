import './support/mocks';
import { fireEvent, screen, userEvent } from '@testing-library/react-native';
import { useState, type ComponentProps } from 'react';
import type { Beach } from '@/api/types';
import { CampaignFilters, filterLabels, NO_FILTERS, type CampaignFilterValues } from '@/components/CampaignFilters';
import { Button } from '@/components/ui';
import { DISTRICTS } from '@/lib/domain';
import { beach } from './support/data';
import { pressAndroidBack } from './support/gestures';
import { freezeClock, renderApp, wait } from './support/render';

const SLIDE = 300;
const user = userEvent.setup();
const onChange = jest.fn();
const onClose = jest.fn();

// A API ora devolve o nome do distrito, ora o código.
const BEACHES: Beach[] = [
  beach(),
  beach({ id: 'p2', name: 'Praia da Memória', municipality: 'Matosinhos', district: 'porto' }),
  beach({ id: 'p3', name: 'Praia da Rocha', municipality: 'Portimão', district: 'Faro' }),
];

function Page({ value: initial = NO_FILTERS, ...props }: Partial<ComponentProps<typeof CampaignFilters>>) {
  const [open, setOpen] = useState(true);
  const [value, setValue] = useState(initial);
  return (
    <>
      <Button title="Filtrar" onPress={() => setOpen(true)} />
      <CampaignFilters
        beaches={BEACHES}
        resultLabel="Ver 3 limpezas"
        {...props}
        open={open}
        onClose={() => {
          onClose();
          setOpen(false);
        }}
        value={value}
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
      />
    </>
  );
}

const values = (changes: Partial<CampaignFilterValues>): CampaignFilterValues => ({ ...NO_FILTERS, ...changes });
const row = (name: string) => screen.getByRole('button', { name });
const options = () => screen.getAllByRole('radio').map((option) => option);
const pick = (name: string) => user.press(screen.getByRole('radio', { name }));
// O leitor de ecrã diz o valor atual do filtro como dica da linha.
const expectDetail = (name: string, detail: string) => {
  expect(row(name)).toHaveTextContent(`${name}${detail}`);
  expect(row(name)).toHaveProp('accessibilityHint', detail);
};

beforeEach(() => void freezeClock());

it('sem filtros, cada linha diz que mostra tudo e não há nada para limpar', async () => {
  await renderApp(<Page />);
  expect(screen.getByRole('header', { name: 'Filtros' })).toBeOnTheScreen();
  expect(screen.getByRole('switch', { name: 'Só as minhas' })).not.toBeChecked();
  expectDetail('Data', 'Qualquer data');
  expectDetail('Distrito', 'Todos os distritos');
  expectDetail('Praia', 'Todas as praias');
  expect(row('Limpar filtros')).toBeDisabled();
});

it('liga e desliga "Só as minhas"', async () => {
  await renderApp(<Page />);
  const mine = () => screen.getByRole('switch', { name: 'Só as minhas' });
  await fireEvent(mine(), 'valueChange', true);
  expect(onChange).toHaveBeenLastCalledWith(values({ mine: true }));
  expect(mine()).toBeChecked();
  await fireEvent(mine(), 'valueChange', false);
  expect(onChange).toHaveBeenLastCalledWith(NO_FILTERS);
});

it.each([
  ['Próximos 7 dias', 'week'],
  ['Este fim de semana', 'weekend'],
  ['Este mês', 'month'],
  ['Próximo mês', 'nextMonth'],
  ['Já começaram', 'past'],
] as const)('filtra por data: %s', async (label, key) => {
  await renderApp(<Page />);
  await user.press(row('Data'));
  expect(screen.getByRole('header', { name: 'Data' })).toBeOnTheScreen();
  expect(screen.getByRole('radio', { name: 'Qualquer data' })).toBeChecked();
  await pick(label);
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith(values({ dates: key }));
  expect(screen.getByRole('header', { name: 'Filtros' })).toBeOnTheScreen();
  expectDetail('Data', label);
});

it('volta a "Qualquer data"', async () => {
  await renderApp(<Page value={values({ dates: 'week' })} />);
  await user.press(row('Data'));
  expect(screen.getByRole('radio', { name: 'Próximos 7 dias' })).toBeChecked();
  await pick('Qualquer data');
  expect(onChange).toHaveBeenCalledWith(NO_FILTERS);
});

describe('distrito', () => {
  it('só mostra os distritos com praias', async () => {
    await renderApp(<Page />);
    await user.press(row('Distrito'));
    expect(options()).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'Todos os distritos' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Porto' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Faro' })).toBeOnTheScreen();
  });

  it('mostra todos enquanto não se sabe que praias há', async () => {
    await renderApp(<Page beaches={undefined} />);
    await user.press(row('Distrito'));
    expect(options()).toHaveLength(DISTRICTS.length + 1);
  });

  it('mudar de distrito tira a praia escolhida', async () => {
    await renderApp(<Page value={values({ district: 'porto', beachId: 'p1' })} />);
    expectDetail('Praia', 'Praia de Matosinhos');
    await user.press(row('Distrito'));
    await pick('Faro');
    expect(onChange).toHaveBeenCalledWith(values({ district: 'faro' }));
    expectDetail('Praia', 'Todas as praias');
  });

  it.each([
    ['o mesmo distrito', 'Porto', 'porto'],
    ['todos os distritos', 'Todos os distritos', null],
  ])('escolher %s mantém a praia', async (_name, label, district) => {
    await renderApp(<Page value={values({ district: 'porto', beachId: 'p2' })} />);
    await user.press(row('Distrito'));
    await pick(label);
    expect(onChange).toHaveBeenCalledWith(values({ district, beachId: 'p2' }));
    expectDetail('Praia', 'Praia da Memória');
  });
});

describe('praia', () => {
  it('distingue as praias pelo concelho', async () => {
    await renderApp(<Page />);
    await user.press(row('Praia'));
    expect(options()).toHaveLength(4);
    await pick('Praia da Rocha, Portimão');
    expect(onChange).toHaveBeenCalledWith(values({ beachId: 'p3' }));
    expectDetail('Praia', 'Praia da Rocha');
  });

  it('com um distrito escolhido, só mostra as praias dele', async () => {
    await renderApp(<Page value={values({ district: 'porto' })} />);
    await user.press(row('Praia'));
    expect(options()).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'Praia da Memória, Matosinhos' })).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: /Rocha/ })).not.toBeOnTheScreen();
  });
});

describe('segundo nível', () => {
  it.each([
    ['a seta', () => user.press(screen.getByRole('button', { name: 'Voltar' }))],
    ['o botão de voltar do Android', () => pressAndroidBack(screen.getByRole('header'))],
  ])('%s volta aos filtros sem mudar nada', async (_name, back) => {
    await renderApp(<Page />);
    expect(screen.queryByRole('button', { name: 'Voltar' })).not.toBeOnTheScreen();
    await user.press(row('Distrito'));
    await back();
    await wait(SLIDE);
    expect(screen.getByRole('header', { name: 'Filtros' })).toBeOnTheScreen();
    expect(onChange).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('os botões de baixo só existem no primeiro nível', async () => {
    await renderApp(<Page />);
    await user.press(row('Data'));
    expect(screen.queryByRole('button', { name: 'Ver 3 limpezas' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Limpar filtros' })).not.toBeOnTheScreen();
  });

  it('fechar a meio volta a abrir nos filtros', async () => {
    await renderApp(<Page />);
    await user.press(row('Data'));
    await user.press(screen.getByRole('button', { name: 'Fechar' }));
    await wait(SLIDE);
    expect(onClose).toHaveBeenCalledTimes(1);
    await user.press(screen.getByRole('button', { name: 'Filtrar' }));
    expect(screen.getByRole('header', { name: 'Filtros' })).toBeOnTheScreen();
  });
});

it('limpar tira todos os filtros e deixa o painel aberto', async () => {
  await renderApp(<Page value={{ mine: true, dates: 'month', district: 'porto', beachId: 'p1' }} />);
  await user.press(row('Limpar filtros'));
  await wait(SLIDE);
  expect(onChange).toHaveBeenCalledWith(NO_FILTERS);
  expect(row('Limpar filtros')).toBeDisabled();
  expectDetail('Distrito', 'Todos os distritos');
  expect(onClose).not.toHaveBeenCalled();
});

it('o botão com o número de resultados fecha', async () => {
  const { rerender } = await renderApp(<Page />);
  await rerender(<Page resultLabel="Ver 1 limpeza" />);
  await user.press(row('Ver 1 limpeza'));
  await wait(SLIDE);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('header', { name: 'Filtros' })).not.toBeOnTheScreen();
});

it('resume os filtros ligados, pela ordem do painel', () => {
  expect(filterLabels(NO_FILTERS, BEACHES)).toEqual([]);
  expect(filterLabels({ mine: true, dates: 'week', district: 'porto', beachId: 'p1' }, BEACHES)).toEqual(['só as minhas', 'próximos 7 dias', 'Porto', 'Praia de Matosinhos']);
  expect(filterLabels(values({ beachId: 'p1' }))).toEqual(['uma praia']);
});
