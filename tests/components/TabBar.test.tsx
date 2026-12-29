import './support/mocks';
import { useNavigation } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { userEvent } from '@testing-library/react-native';
import { useEffect, type ReactElement } from 'react';
import { Text } from 'react-native';
import type { Profile } from '@/api/types';
import TabsLayout from '@/app/(tabs)/_layout';
import { admin, organizer, volunteer } from './support/data';
import { expectAllTappablesNamed } from './support/accessibility';
import { freezeClock, signInAs } from './support/render';

function page(name: string) {
  return function Page() {
    return <Text>{`Página ${name}`}</Text>;
  };
}

// Um ecrã que esconde a barra, como o mapa com uma folha aberta.
function Hidden() {
  const navigation = useNavigation();
  useEffect(() => navigation.setOptions({ tabBarStyle: { display: 'none' } }), [navigation]);
  return <Text>Sem barra</Text>;
}

const show = (profile: Profile | null, index: () => ReactElement = page('mapa')) => {
  signInAs(profile);
  return renderRouter({
    '(tabs)/_layout': TabsLayout,
    '(tabs)/index': index,
    '(tabs)/dashboard': page('resumo'),
    '(tabs)/campaigns': page('limpezas'),
    '(tabs)/impact': page('impacto'),
    '(tabs)/people': page('pessoas'),
    '(tabs)/profile': page('perfil'),
  });
};
const names = () => screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel);

beforeEach(() => void freezeClock());

it.each([
  ['um voluntário', volunteer, ['Limpezas', 'Praias', 'Impacto', 'Perfil']],
  ['quem organiza', organizer, ['Limpezas', 'Praias', 'Perfil']],
  ['um administrador', admin, ['Resumo', 'Limpezas', 'Praias', 'Pessoas', 'Perfil']],
])('%s tem os seus separadores', async (_name, profile, expected) => {
  await show(profile);
  expect(names()).toEqual(expected);
  expect(expectAllTappablesNamed()).toEqual(expected);
});

it('um visitante não tem barra', async () => {
  await show(null);
  expect(screen.getByText('Página mapa')).toBeOnTheScreen();
  expect(screen.queryByRole('tab')).not.toBeOnTheScreen();
});

it('tocar num separador abre a página e assinala-o', async () => {
  await show(volunteer);
  expect(screen.getByRole('tab', { name: 'Praias' })).toBeSelected();
  await userEvent.setup().press(screen.getByRole('tab', { name: 'Limpezas' }));
  expect(screen.getByText('Página limpezas')).toBeOnTheScreen();
  expect(screen.getByRole('tab', { name: 'Limpezas' })).toBeSelected();
  expect(screen.getByRole('tab', { name: 'Praias' })).not.toBeSelected();
});

it('desaparece quando o ecrã a esconde', async () => {
  await show(volunteer, Hidden);
  expect(screen.getByText('Sem barra')).toBeOnTheScreen();
  expect(screen.queryByRole('tab')).not.toBeOnTheScreen();
});
