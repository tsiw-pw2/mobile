import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { updateProfile } from '@/api/services';
import { Button, Field } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { ageFromBirthDate, errorMessage, MIN_AGE } from '@/lib/domain';
import { colors, spacing } from '@/lib/theme';

export default function EditProfileScreen() {
  const { profile, setProfile } = useAuth();
  const [name, setName] = useState(profile?.name ?? '');
  const [email, setEmail] = useState(profile?.email ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [birthDate, setBirthDate] = useState(profile?.birthDate ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function validate() {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Indica o teu nome.';
    if (!email.trim()) next.email = 'Indica o email.';
    const digits = phone.replace(/\D/g, '');
    if (phone.trim() && (digits.length < 9 || digits.length > 15)) next.phone = 'O telefone deve ter entre 9 e 15 dígitos.';
    if (birthDate.trim()) {
      const age = ageFromBirthDate(birthDate.trim());
      if (age == null || age > 120) next.birthDate = 'Usa o formato AAAA-MM-DD.';
      else if (age < MIN_AGE) next.birthDate = `Precisas de ter pelo menos ${MIN_AGE} anos.`;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function save() {
    if (!validate()) return;
    setFormError(null);
    setSaving(true);
    try {
      const updated = await updateProfile({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        birthDate: birthDate.trim(),
      });
      setProfile(updated);
      router.back();
    } catch (e) {
      setFormError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Field label="Nome" value={name} onChangeText={setName} error={errors.name} />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <Field label="Telefone" value={phone} onChangeText={setPhone} error={errors.phone} keyboardType="phone-pad" placeholder="912345678" />
        <Field
          label="Data de nascimento"
          value={birthDate}
          onChangeText={setBirthDate}
          error={errors.birthDate}
          placeholder="AAAA-MM-DD"
          keyboardType="numbers-and-punctuation"
        />
        {formError ? <Text style={styles.error}>{formError}</Text> : null}
        <Button title="Guardar" icon="checkmark" onPress={save} loading={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.xl },
  error: { color: colors.danger, marginBottom: spacing.md, textAlign: 'center' },
});
