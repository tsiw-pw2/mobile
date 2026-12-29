import { screen } from '@testing-library/react-native';
import type { TestInstance } from 'test-renderer';

// Tudo o que responde ao toque: botões, campos e interruptores.
const isTappable = (e: TestInstance) => typeof e.props.onClick === 'function' || e.type === 'TextInput' || e.type === 'RCTSwitch';

export const tappables = () => screen.container.queryAll(isTappable);

// Um leitor de ecrã tem de dizer o que é e como se chama. Devolve os nomes, para o teste confirmar o que encontrou.
export function expectAllTappablesNamed(): string[] {
  const found = tappables();
  expect(found.length).toBeGreaterThan(0);
  return found.map((element) => {
    // Os campos de texto e os interruptores já têm papel próprio no sistema.
    if (typeof element.props.onClick === 'function') expect(element.props.accessibilityRole ?? element.props.role).toEqual(expect.any(String));
    expect(element).toHaveAccessibleName();
    const name = String(element.props.accessibilityLabel ?? '');
    expect(name).not.toMatch(/undefined|null|NaN/);
    return name;
  });
}
