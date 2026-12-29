import './support/mocks';
import { screen, userEvent } from '@testing-library/react-native';
import { useState } from 'react';
import { MonthCalendar } from '@/components/MonthCalendar';
import { freezeClock, renderApp } from './support/render';

const user = userEvent.setup();
const onChange = jest.fn();
const button = (name: string) => screen.getByRole('button', { name });

function Page({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <MonthCalendar
      value={value}
      onChange={(day) => {
        onChange(day);
        setValue(day);
      }}
    />
  );
}

beforeEach(() => void freezeClock());

it('abre no mês atual, com todos os dias', async () => {
  await renderApp(<Page />);
  expect(screen.getByText('Março de 2027')).toBeOnTheScreen();
  expect(screen.getAllByRole('button', { name: / de março$/ })).toHaveLength(31);
});

it('os dias que já passaram estão desligados', async () => {
  await renderApp(<Page />);
  expect(button('Segunda-feira, 1 de março')).toBeDisabled();
  expect(button('Terça-feira, 9 de março')).toBeDisabled();
  await user.press(button('Terça-feira, 9 de março'));
  expect(onChange).not.toHaveBeenCalled();
});

it('hoje e os dias seguintes escolhem-se', async () => {
  await renderApp(<Page />);
  await user.press(button('Quarta-feira, 10 de março'));
  expect(onChange).toHaveBeenLastCalledWith('2027-03-10');
  expect(button('Quarta-feira, 10 de março')).toBeSelected();
  await user.press(button('Sábado, 20 de março'));
  expect(onChange).toHaveBeenLastCalledWith('2027-03-20');
  expect(button('Sábado, 20 de março')).toBeSelected();
  expect(button('Quarta-feira, 10 de março')).not.toBeSelected();
});

it('anda para a frente e volta, mas nunca para antes do mês atual', async () => {
  await renderApp(<Page />);
  expect(button('Mês anterior')).toBeDisabled();
  await user.press(button('Mês seguinte'));
  expect(screen.getByText('Abril de 2027')).toBeOnTheScreen();
  expect(button('Quinta-feira, 1 de abril')).toBeEnabled();
  await user.press(button('Mês anterior'));
  expect(screen.getByText('Março de 2027')).toBeOnTheScreen();
  expect(button('Mês anterior')).toBeDisabled();
});

it('passa de ano', async () => {
  await renderApp(<Page initial="2027-12-31" />);
  expect(button('Sexta-feira, 31 de dezembro')).toBeSelected();
  await user.press(button('Mês seguinte'));
  expect(screen.getByText('Janeiro de 2028')).toBeOnTheScreen();
  expect(button('Sábado, 1 de janeiro')).not.toBeSelected();
});
