import * as Haptics from 'expo-haptics';
import { useNavigation } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

// Tempo para ler a confirmação no botão.
export const DONE_MS = 1000;

// Confirma no próprio botão (`<Button done={done} />`) e só depois segue, por exemplo para fechar a página.
export function useDone() {
  const navigation = useNavigation();
  const [state, setState] = useState<{ label: string; then: () => void } | null>(null);

  // Se a pessoa sair antes do tempo, já não há nada para fechar. Se outra página abriu por cima, não se mexe nela.
  useEffect(() => {
    if (!state) return;
    const timer = setTimeout(() => (navigation.isFocused() ? state.then() : setState(null)), DONE_MS);
    return () => clearTimeout(timer);
  }, [state, navigation]);

  const finish = useCallback((label: string, then: () => void) => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    AccessibilityInfo.announceForAccessibility(label);
    setState({ label, then });
  }, []);
  const reset = useCallback(() => setState(null), []);

  return { done: state?.label ?? null, finish, reset };
}
