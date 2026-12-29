import './support/mocks';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { fireEvent, screen, userEvent } from '@testing-library/react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ReactElement } from 'react';
import { useForm, type Control } from 'react-hook-form';
import { Platform } from 'react-native';
import { z } from 'zod';
import { FormDateField, FormError, FormField, FormSelectField } from '@/components/form';
import { Button } from '@/components/ui';
import { drag, pressAndroidBack } from './support/gestures';
import { freezeClock, renderApp, TODAY, wait } from './support/render';

type Values = { value: string };
type Props = { initial?: string; children: (control: Control<Values>) => ReactElement };

const SLIDE = 300;
const user = userEvent.setup();
const onSubmit = jest.fn();

const schema = z.object({ value: z.string().min(1, 'Preenche este campo.') });

// Um formulário de um campo, obrigatório.
function Form({ initial = '', children }: Props) {
  const { control, handleSubmit } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { value: initial } });
  return (
    <>
      {children(control)}
      <Button title="Guardar" onPress={() => void handleSubmit((values) => onSubmit(values.value))()} />
    </>
  );
}

const show = (field: Props['children'], initial?: string) => renderApp(<Form initial={initial}>{field}</Form>);
const save = async () => {
  await user.press(screen.getByRole('button', { name: 'Guardar' }));
  await wait();
};

beforeEach(() => void freezeClock());
afterEach(() => jest.restoreAllMocks());

describe('campo de texto', () => {
  it('guarda o que se escreve', async () => {
    await show((control) => <FormField control={control} name="value" label="Nome" hint="Como aparece no mapa." />);
    expect(screen.getByText('Como aparece no mapa.')).toBeOnTheScreen();
    await user.type(screen.getByLabelText('Nome'), 'Praia Azul');
    await save();
    expect(onSubmit).toHaveBeenCalledWith('Praia Azul');
  });

  it('mostra o erro no lugar da dica e tira-o ao corrigir', async () => {
    await show((control) => <FormField control={control} name="value" label="Nome" hint="Como aparece no mapa." />);
    await save();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Preenche este campo.')).toBeOnTheScreen();
    expect(screen.queryByText('Como aparece no mapa.')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Nome')).toHaveProp('accessibilityHint', 'Preenche este campo.');
    await user.type(screen.getByLabelText('Nome'), 'A');
    expect(screen.queryByText('Preenche este campo.')).not.toBeOnTheScreen();
  });

  it('assinala os campos opcionais', async () => {
    await show((control) => <FormField control={control} name="value" label="Descrição" optional />);
    expect(screen.getByText('Descrição (opcional)')).toBeOnTheScreen();
  });

  it('mostra e volta a esconder a palavra-passe', async () => {
    await show((control) => <FormField control={control} name="value" label="Palavra-passe" secureTextEntry />, 'segredo1');
    const field = screen.getByLabelText('Palavra-passe');
    expect(field).toHaveProp('secureTextEntry', true);
    await user.press(screen.getByRole('button', { name: 'Mostrar palavra-passe' }));
    expect(field).toHaveProp('secureTextEntry', false);
    await user.press(screen.getByRole('button', { name: 'Esconder palavra-passe' }));
    expect(field).toHaveProp('secureTextEntry', true);
  });
});

describe('escolha de uma lista', () => {
  const OPTIONS = [
    { key: 'porto', label: 'Porto' },
    { key: 'faro', label: 'Faro' },
  ];
  const onSelect = jest.fn();
  const select = (props: { disabled?: boolean; placeholder?: string } = {}, initial?: string) =>
    show((control) => <FormSelectField control={control} name="value" label="Distrito" options={OPTIONS} onSelect={onSelect} {...props} />, initial);

  it('abre as opções, aplica a escolhida e guarda a sua chave', async () => {
    await select();
    expect(screen.getByText('Escolher')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Distrito: por escolher' }));
    await user.press(screen.getByRole('radio', { name: 'Faro' }));
    await wait(SLIDE);
    expect(onSelect).toHaveBeenCalledWith('faro');
    expect(screen.getByRole('button', { name: 'Distrito: Faro' })).toHaveTextContent('Faro');
    await save();
    expect(onSubmit).toHaveBeenCalledWith('faro');
  });

  it('assinala a opção atual', async () => {
    await select({}, 'porto');
    await user.press(screen.getByRole('button', { name: 'Distrito: Porto' }));
    expect(screen.getByRole('radio', { name: 'Porto' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Faro' })).not.toBeChecked();
  });

  it('desativado, não abre e diz porquê', async () => {
    await select({ disabled: true, placeholder: 'Escolhe primeiro o país' });
    const field = screen.getByRole('button', { name: 'Distrito: por escolher' });
    expect(field).toBeDisabled();
    expect(field).toHaveTextContent('Escolhe primeiro o país');
    expect(field).toHaveProp('accessibilityHint', 'Escolhe primeiro o país');
    await user.press(field);
    await wait(SLIDE);
    expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
  });

  it('mostra o erro e tira-o ao escolher', async () => {
    await select();
    await save();
    expect(screen.getByText('Preenche este campo.')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Distrito: por escolher' }));
    await user.press(screen.getByRole('radio', { name: 'Porto' }));
    await wait(SLIDE);
    expect(screen.queryByText('Preenche este campo.')).not.toBeOnTheScreen();
  });
});

describe('data e hora no iPhone', () => {
  type DateProps = Omit<Parameters<typeof FormDateField<Values>>[0], 'control' | 'name' | 'label'>;
  const date = (props: DateProps = {}, initial?: string) => show((control) => <FormDateField control={control} name="value" label="Dia" {...props} />, initial);
  const field = (shown = 'por escolher') => screen.getByRole('button', { name: `Dia: ${shown}` });
  const picker = () => screen.getByTestId('seletor');
  const turnTo = (day: Date) => fireEvent(picker(), 'valueChange', {}, day);
  const isClosed = () => expect(screen.queryByTestId('seletor')).not.toBeOnTheScreen();

  it('só guarda a data depois de confirmar', async () => {
    await date();
    await user.press(field());
    expect(format(picker().props.value, 'yyyy-MM-dd')).toBe(TODAY);
    await turnTo(new Date(2027, 2, 20));
    expect(field()).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Confirmar' }));
    await wait(SLIDE);
    isClosed();
    expect(field('20 de março de 2027')).toHaveTextContent('20 de março de 2027');
    await save();
    expect(onSubmit).toHaveBeenCalledWith('2027-03-20');
  });

  it.each([
    ['Cancelar', () => user.press(screen.getByRole('button', { name: 'Cancelar' }))],
    ['um toque fora', () => user.press(screen.getAllByRole('button', { name: 'Fechar', includeHiddenElements: true })[0])],
    ['o botão de voltar', () => pressAndroidBack(picker())],
    ['arrastar o título para baixo', () => drag(screen.getAllByText('Dia')[1], { dy: 120 })],
  ])('%s fecha e mantém a data anterior', async (_name, leave) => {
    await date({}, '2027-03-15');
    await user.press(field('15 de março de 2027'));
    await turnTo(new Date(2027, 2, 20));
    await leave();
    await wait(SLIDE);
    isClosed();
    expect(field('15 de março de 2027')).toBeOnTheScreen();
  });

  it('arrastar nas rodas não fecha o painel', async () => {
    await date();
    await user.press(field());
    expect(await drag(picker(), { dy: 200 })).toBe(false);
    await wait(SLIDE);
    expect(picker()).toBeOnTheScreen();
  });

  it('abre dentro dos limites', async () => {
    await date({ minimumDate: new Date(2027, 2, 12) });
    await user.press(field());
    expect(picker()).toHaveProp('value', new Date(2027, 2, 12));
    expect(picker()).toHaveProp('minimumDate', new Date(2027, 2, 12));
  });

  it('sem valor, abre na data sugerida', async () => {
    await date({ initialDate: new Date(2007, 0, 1), maximumDate: new Date(2027, 2, 10) });
    await user.press(field());
    expect(picker()).toHaveProp('value', new Date(2007, 0, 1));
  });

  it('só dá para limpar quando pode ficar vazio e já tem valor', async () => {
    await date({ clearable: true }, '2027-03-15');
    await user.press(field('15 de março de 2027'));
    expect(screen.queryByRole('button', { name: 'Cancelar' })).not.toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Limpar' }));
    await wait(SLIDE);
    await user.press(field());
    expect(screen.queryByRole('button', { name: 'Limpar' })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeOnTheScreen();
  });

  it('escolhe uma hora', async () => {
    await date({ mode: 'time' }, '09:30');
    await user.press(field('09:30'));
    await turnTo(new Date(2027, 2, 10, 14, 5));
    await user.press(screen.getByRole('button', { name: 'Confirmar' }));
    await wait(SLIDE);
    expect(field('14:05')).toBeOnTheScreen();
  });

  it('troca a dica pelo erro', async () => {
    await date({ hint: 'A partir de amanhã.' });
    expect(screen.getByText('A partir de amanhã.')).toBeOnTheScreen();
    await save();
    expect(screen.getByText('Preenche este campo.')).toBeOnTheScreen();
    expect(screen.queryByText('A partir de amanhã.')).not.toBeOnTheScreen();
    expect(field()).toHaveProp('accessibilityHint', 'Preenche este campo.');
  });

  it('no Android usa a janela do sistema', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await date({ clearable: true }, '2027-03-15');
    await user.press(field('15 de março de 2027'));
    isClosed();
    const open = jest.mocked(DateTimePickerAndroid.open);
    expect(open).toHaveBeenCalledTimes(1);
    const options = open.mock.calls[0][0];
    expect(options).toMatchObject({ value: new Date(2027, 2, 15), mode: 'date', neutralButton: { label: 'Limpar' } });
  });
});

describe('erro geral', () => {
  it('é anunciado como alerta e não ocupa espaço sem mensagem', async () => {
    const { rerender } = await renderApp(<FormError>Sem ligação.</FormError>);
    expect(screen.getByRole('alert')).toHaveTextContent('Sem ligação.');
    await rerender(<FormError />);
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  });
});
