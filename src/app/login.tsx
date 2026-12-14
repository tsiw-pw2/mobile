import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Field, LogoMark } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { API_URL } from '@/lib/config';
import { errorMessage } from '@/lib/domain';
import { colors, palette, spacing } from '@/lib/theme';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!email.trim() || !password) {
      setError('Indica o email e a palavra-passe.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await signIn(email, password);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.hero}>
            <LogoMark size={44} />
            <Text style={styles.brand}>Mariva</Text>
            <Text style={styles.tagline}>Junta-te às campanhas de limpeza de praias perto de ti.</Text>
          </View>

          <Field
            label="Email"
            required
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="support@mariva.com"
          />
          <Field
            label="Palavra-passe"
            required
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password"
            placeholder="A sua palavra-passe"
            onSubmitEditing={submit}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Button title="Entrar" onPress={submit} loading={loading} />

          <View style={styles.footer}>
            <Link href="/register" style={styles.link}>
              Criar conta?
            </Link>
          </View>
          <Text style={styles.apiInfo}>API: {API_URL}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.white },
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl, maxWidth: 420, width: '100%', alignSelf: 'center' },
  hero: { alignItems: 'center', marginBottom: 32 },
  brand: { fontSize: 24, lineHeight: 32, fontWeight: '600', color: palette.neutral950, marginTop: spacing.lg, letterSpacing: -0.3 },
  tagline: { fontSize: 14, lineHeight: 20, color: palette.neutral600, textAlign: 'center', marginTop: 6 },
  error: { color: colors.danger, fontSize: 14, fontWeight: '500', marginTop: -spacing.sm, marginBottom: spacing.lg },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.lg },
  link: { fontFamily: 'Inter', color: palette.neutral600, fontSize: 13, fontWeight: '500' },
  apiInfo: { textAlign: 'center', color: palette.neutral400, fontSize: 12, marginTop: spacing.xl },
});
