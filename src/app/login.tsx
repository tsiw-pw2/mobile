import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Link } from 'expo-router';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FormError, FormField, FormScroll } from '@/components/form';
import { Button, LogoMark } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { loginForm, showServerError } from '@/lib/forms';
import { colors, palette, spacing } from '@/lib/theme';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const login = useMutation({ mutationFn: (v: { email: string; password: string }) => signIn(v.email, v.password) });
  const { control, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(loginForm),
    defaultValues: { email: '', password: '' },
  });

  const submit = handleSubmit(async (values) => {
    try {
      await login.mutateAsync(values);
    } catch (e) {
      showServerError(e, values, setError);
    }
  });

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <FormScroll contentContainerStyle={styles.container}>
        <View style={styles.hero}>
          <LogoMark size={44} />
          <Text style={styles.brand}>Mariva</Text>
          <Text style={styles.tagline}>Junta-te às campanhas de limpeza de praias perto de ti.</Text>
        </View>

        <FormField
          control={control}
          name="email"
          label="Email"
          required
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="support@mariva.com"
        />
        <FormField
          control={control}
          name="password"
          label="Palavra-passe"
          required
          secureTextEntry
          autoComplete="password"
          placeholder="A sua palavra-passe"
          onSubmitEditing={() => void submit()}
        />

        <FormError style={styles.error}>{formState.errors.root?.message}</FormError>

        <Button title="Entrar" onPress={submit} loading={formState.isSubmitting} />

        <View style={styles.footer}>
          <Link href="/register" style={styles.link}>
            Criar conta?
          </Link>
        </View>
      </FormScroll>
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
});
