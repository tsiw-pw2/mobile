// Navegação simulada, para os componentes que só precisam de abrir outro ecrã.
import { router } from 'expo-router';

jest.mock('expo-router', () => {
  const isFocused = jest.fn(() => true);
  return {
    router: { push: jest.fn(), navigate: jest.fn(), dismissTo: jest.fn(), replace: jest.fn(), back: jest.fn(), setParams: jest.fn(), canGoBack: jest.fn(() => true) },
    useNavigation: () => ({ isFocused }),
    isFocused,
  };
});

export const navigation = jest.mocked(router);

// Se o ecrã do componente é o que está à vista, ou se há outro aberto por cima.
export const isFocused = jest.requireMock<{ isFocused: jest.Mock<boolean, []> }>('expo-router').isFocused;
