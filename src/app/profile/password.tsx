import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { changePassword } from '@/api/services';
import { Button, Field } from '@/components/ui';
import { errorMessage } from '@/lib/domain';
import { colors, spacing } from '@/lib/theme';

export default function ChangePasswordScreen() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!current) return setError('Indica a palavra-passe atual.');
    if (next.length < 8) return setError('A nova palavra-passe deve ter pelo menos 8 caracteres.');
    if (next !== confirm) return setError('As palavras-passe não coincidem.');
    setError(null);
    setSaving(true);
    try {
      await changePassword(current, next);
      Alert.alert('Palavra-passe alterada', 'A tua palavra-passe foi atualizada.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Field label="Palavra-passe atual" value={current} onChangeText={setCurrent} secureTextEntry />
        <Field label="Nova palavra-passe" value={next} onChangeText={setNext} secureTextEntry hint="Mínimo de 8 caracteres." />
        <Field label="Confirmar nova palavra-passe" value={confirm} onChangeText={setConfirm} secureTextEntry />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button title="Alterar palavra-passe" onPress={save} loading={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.xl },
  error: { color: colors.danger, marginBottom: spacing.md, textAlign: 'center' },
});
