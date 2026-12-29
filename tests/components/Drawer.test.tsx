import './support/mocks';
import { fireEvent, screen, userEvent } from '@testing-library/react-native';
import { useState, type ComponentProps } from 'react';
import { Text } from 'react-native';
import { Drawer } from '@/components/Drawer';
import { Button } from '@/components/ui';
import { drag, pressAndroidBack, scrollerOf } from './support/gestures';
import { freezeClock, renderApp, wait } from './support/render';

const SLIDE = 300;
const user = userEvent.setup();
const onClose = jest.fn();
const isOpen = () => expect(screen.getByText('Conteúdo')).toBeOnTheScreen();
const isClosed = () => expect(screen.queryByText('Conteúdo')).not.toBeOnTheScreen();

function Page({ children = () => <Text>Conteúdo</Text>, ...props }: Partial<ComponentProps<typeof Drawer>>) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button title="Abrir" onPress={() => setOpen(true)} />
      <Drawer
        title="Filtros"
        {...props}
        open={open}
        onClose={() => {
          onClose();
          setOpen(false);
        }}
      >
        {children}
      </Drawer>
    </>
  );
}

beforeEach(() => void freezeClock());

it('mostra o título, o conteúdo e o rodapé', async () => {
  await renderApp(<Page footer={() => <Text>Rodapé</Text>} />);
  expect(screen.getByRole('header', { name: 'Filtros' })).toBeOnTheScreen();
  isOpen();
  expect(screen.getByText('Rodapé')).toBeOnTheScreen();
});

it.each([
  ['o X', () => user.press(screen.getByRole('button', { name: 'Fechar' }))],
  ['um toque fora', () => user.press(screen.getAllByRole('button', { name: 'Fechar', includeHiddenElements: true })[0])],
  ['o botão de voltar do Android', () => pressAndroidBack(screen.getByRole('header'))],
  ['arrastar o título para baixo', () => drag(screen.getByRole('header'), { dy: 120 })],
  ['arrastar o conteúdo para baixo', () => drag(screen.getByText('Conteúdo'), { dy: 120 })],
  ['um gesto rápido', () => drag(screen.getByRole('header'), { dy: 40, ms: 40 })],
])('%s fecha, uma só vez', async (_name, leave) => {
  await renderApp(<Page />);
  await leave();
  await wait(SLIDE);
  isClosed();
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('só sai do ecrã depois de descer', async () => {
  await renderApp(<Page />);
  await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));
  await wait(200);
  isOpen();
  expect(onClose).not.toHaveBeenCalled();
  await wait(100);
  isClosed();
});

it('se o ecrã atualizar enquanto desce, fecha na mesma a tempo', async () => {
  const { rerender } = await renderApp(<Page />);
  await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));
  await wait(200);
  await rerender(<Page />);
  await wait(50);
  isClosed();
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('um arrasto curto volta ao sítio', async () => {
  await renderApp(<Page />);
  expect(await drag(screen.getByRole('header'), { dy: 50 })).toBe(true);
  await wait(SLIDE);
  isOpen();
});

it('se o ecrã atualizar a meio do arrasto, o gesto continua', async () => {
  const { rerender } = await renderApp(<Page />);
  await drag(screen.getByRole('header'), { dy: 120, midway: () => rerender(<Page title="Filtros da lista" />) });
  await wait(SLIDE);
  isClosed();
});

it('com a lista a meio, arrastar o conteúdo não fecha', async () => {
  await renderApp(<Page />);
  await user.scrollTo(scrollerOf(screen.getByText('Conteúdo')), { y: 100 });
  expect(await drag(screen.getByText('Conteúdo'), { dy: 200 })).toBe(false);
  await wait(SLIDE);
  isOpen();
});

it('corre a ação seguinte só depois de fechar, e só a primeira', async () => {
  const order: string[] = [];
  onClose.mockImplementationOnce(() => order.push('fechou'));
  await renderApp(
    <Page>
      {(close) => (
        <>
          <Text>Conteúdo</Text>
          <Button title="Editar" onPress={() => close(() => order.push('editar'))} />
          <Button title="Partilhar" onPress={() => close(() => order.push('partilhar'))} />
        </>
      )}
    </Page>,
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Editar' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Partilhar' }));
  expect(order).toEqual([]);
  await wait(SLIDE);
  expect(order).toEqual(['fechou', 'editar']);
});

it('no segundo nível, a seta e o botão do Android voltam atrás sem fechar', async () => {
  const onBack = jest.fn();
  await renderApp(<Page onBack={onBack} />);
  await user.press(screen.getByRole('button', { name: 'Voltar' }));
  await pressAndroidBack(screen.getByRole('header'));
  await wait(SLIDE);
  expect(onBack).toHaveBeenCalledTimes(2);
  isOpen();
});

it('volta a abrir depois de fechado', async () => {
  await renderApp(<Page />);
  await user.press(screen.getByRole('button', { name: 'Fechar' }));
  await wait(SLIDE);
  await user.press(screen.getByRole('button', { name: 'Abrir' }));
  isOpen();
  await drag(screen.getByRole('header'), { dy: 120 });
  await wait(SLIDE);
  isClosed();
  expect(onClose).toHaveBeenCalledTimes(2);
});
