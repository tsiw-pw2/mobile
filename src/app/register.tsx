import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { Button, Field } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { ageFromBirthDate, errorMessage, MIN_AGE } from '@/lib/domain';
import { colors, spacing } from '@/lib/theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function validate() {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = 'Indica o teu nome.';
    if (!EMAIL_RE.test(email.trim())) next.email = 'Email inválido.';
    const age = ageFromBirthDate(birthDate.trim());
    if (age == null || age > 120) next.birthDate = 'Usa o formato AAAA-MM-DD.';
    else if (age < MIN_AGE) next.birthDate = `Precisas de ter pelo menos ${MIN_AGE} anos.`;
    if (password.length < 8) next.password = 'A palavra-passe deve ter pelo menos 8 caracteres.';
    if (confirm !== password) next.confirm = 'As palavras-passe não coincidem.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit() {
    if (!validate()) return;
    setFormError(null);
    setLoading(true);
    try {
      await signUp(name, email, password, birthDate.trim());
    } catch (e) {
      setFormError(errorMessage(e, 'Não foi possível criar a conta.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.intro}>
          Cria uma conta de voluntário para te inscreveres em campanhas de limpeza.
        </Text>
        <Field label="Nome" value={name} onChangeText={setName} error={errors.name} autoComplete="name" />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
        />
        <Field
          label="Data de nascimento"
          value={birthDate}
          onChangeText={setBirthDate}
          error={errors.birthDate}
          placeholder="AAAA-MM-DD"
          keyboardType="numbers-and-punctuation"
          hint={`É preciso ter pelo menos ${MIN_AGE} anos para participar.`}
        />
        <Field
          label="Palavra-passe"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          secureTextEntry
          autoComplete="new-password"
        />
        <Field
          label="Confirmar palavra-passe"
          value={confirm}
          onChangeText={setConfirm}
          error={errors.confirm}
          secureTextEntry
        />
        {formError ? <Text style={styles.error}>{formError}</Text> : null}
        <Button title="Criar conta" onPress={submit} loading={loading} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.xl },
  intro: { color: colors.textSoft, fontSize: 14, lineHeight: 20, marginBottom: spacing.xl },
  error: { color: colors.danger, fontSize: 14, fontWeight: '500', marginBottom: spacing.md },
});
