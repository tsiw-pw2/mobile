import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { Button, Card, SectionTitle } from '@/components/ui';
import { presenceLink } from '@/lib/presence';
import { palette, radius, spacing } from '@/lib/theme';

const IOS_STEPS = [
  'Abre a app Atalhos e toca em “+” para criar um atalho novo.',
  'Adiciona a ação “Abrir URLs” e cola o link copiado acima.',
  'Dá-lhe o nome “Presença Mariva” e guarda.',
  'Vai a Definições › Acessibilidade › Toque › Toque posterior.',
  'Escolhe “Toque duplo” e seleciona o atalho “Presença Mariva”.',
];

const ANDROID_STEPS = [
  'Abre Definições › Sistema › Gestos › Quick Tap (nos Pixel; noutras marcas procura “toque traseiro”).',
  'Ativa o gesto e escolhe “Abrir app”.',
  'Seleciona a app Mariva (no Expo Go, seleciona o Expo Go).',
  'Na app, o atalho “Presença” do perfil leva-te diretamente ao QR.',
];

// Instruções para abrir o ecrã de presença com um toque duplo na parte de trás do telemóvel.
// As apps não conseguem detetar esse gesto: é o sistema (iOS Toque posterior / Android Quick Tap)
// que o converte num atalho, que por sua vez abre o link direto da app.
export default function PresenceSetupScreen() {
  const link = presenceLink();
  const [copied, setCopied] = useState(false);

  async function copy() {
    await Clipboard.setStringAsync(link);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
  }

  const isIos = Platform.OS === 'ios';
  const primary = isIos ? IOS_STEPS : ANDROID_STEPS;
  const secondary = isIos ? ANDROID_STEPS : IOS_STEPS;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <Ionicons name="phone-portrait-outline" size={26} color={palette.neutral800} />
        </View>
        <Text style={styles.heroTitle}>Toque duplo atrás</Text>
        <Text style={styles.heroText}>
          Configura o telemóvel para abrir o QR de presença com dois toques na parte de trás, sem desbloquear menus.
        </Text>
      </View>

      <Card style={styles.tip}>
        <Ionicons name="sync-outline" size={20} color={palette.neutral700} />
        <Text style={styles.tipText}>
          <Text style={styles.tipStrong}>Com a app aberta, roda o pulso duas vezes depressa</Text> (como quem roda uma
          maçaneta) para abrir a presença em qualquer ecrã. O toque duplo atrás serve para quando a app está fechada.
        </Text>
      </Card>

      <Card>
        <Text style={styles.linkLabel}>Link do ecrã de presença</Text>
        <Text style={styles.link} selectable>
          {link}
        </Text>
        <Button
          title={copied ? 'Link copiado' : 'Copiar link'}
          icon={copied ? 'checkmark' : 'copy-outline'}
          variant={copied ? 'secondary' : 'primary'}
          onPress={copy}
          style={{ marginTop: spacing.md }}
        />
      </Card>

      <SectionTitle>{isIos ? 'iPhone' : 'Android'}</SectionTitle>
      <Steps steps={primary} />

      <SectionTitle>{isIos ? 'Android' : 'iPhone'}</SectionTitle>
      <Steps steps={secondary} />

      <Text style={styles.note}>
        No Expo Go o link inclui o IP do computador: se o IP mudar, copia o link outra vez e atualiza o atalho. Numa
        build instalada o link passa a ser fixo (mariva://presence).
      </Text>

      <Button title="Abrir presença agora" icon="qr-code-outline" variant="secondary" onPress={() => router.push('/presence')} />
    </ScrollView>
  );
}

function Steps({ steps }: { steps: string[] }) {
  return (
    <Card style={{ gap: spacing.md }}>
      {steps.map((s, i) => (
        <View key={s} style={styles.step}>
          <View style={styles.stepNum}>
            <Text style={styles.stepNumText}>{i + 1}</Text>
          </View>
          <Text style={styles.stepText}>{s}</Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: 48, gap: spacing.md },
  hero: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: palette.neutral100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 20, fontWeight: '600', color: palette.neutral950 },
  heroText: { fontSize: 14, lineHeight: 20, color: palette.neutral600, textAlign: 'center', maxWidth: 320 },
  tip: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start', backgroundColor: palette.neutral50 },
  tipText: { flex: 1, fontSize: 14, lineHeight: 20, color: palette.neutral700 },
  tipStrong: { fontWeight: '600', color: palette.neutral950 },
  linkLabel: { fontSize: 13, fontWeight: '500', color: palette.neutral500 },
  link: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: '500',
    color: palette.neutral900,
    backgroundColor: palette.neutral50,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  step: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: palette.neutral950,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { color: palette.white, fontSize: 12, fontWeight: '600' },
  stepText: { flex: 1, fontSize: 14, lineHeight: 20, color: palette.neutral700 },
  note: { fontSize: 13, lineHeight: 18, color: palette.neutral500, marginTop: spacing.sm },
});
