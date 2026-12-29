import { router } from 'expo-router';
import { consumePendingRedirect, openLogin, switchToLogin, switchToRegister } from '@/lib/authRedirect';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));

describe('destino depois de iniciar sessão', () => {
  it('abre o login e guarda a campanha de onde se veio, para usar uma só vez', () => {
    openLogin('/campaign/c1');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/login', params: {} });
    expect(consumePendingRedirect()).toBe('/campaign/c1');
    expect(consumePendingRedirect()).toBeNull();
  });

  it('abrir o login sem destino esquece o anterior', () => {
    openLogin('/campaign/c1');
    openLogin();
    expect(consumePendingRedirect()).toBeNull();
  });

  it('leva o email já escrito para o login', () => {
    openLogin(undefined, 'ana@demo.pt');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/login', params: { email: 'ana@demo.pt' } });
  });

  it('de "Criar conta" para o login, troca de ecrã e mantém o destino e o email', () => {
    switchToLogin('/campaign/c1', 'ana@demo.pt');
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/login', params: { email: 'ana@demo.pt' } });
    expect(router.push).not.toHaveBeenCalled();
    expect(consumePendingRedirect()).toBe('/campaign/c1');
  });

  it('do login de volta a "Criar conta", não perde a limpeza de onde se veio', () => {
    switchToLogin('/campaign/c1');
    switchToRegister();
    expect(router.replace).toHaveBeenLastCalledWith({ pathname: '/register', params: { campaign: 'c1' } });
    openLogin();
    switchToRegister();
    expect(router.replace).toHaveBeenLastCalledWith({ pathname: '/register', params: {} });
  });
});
