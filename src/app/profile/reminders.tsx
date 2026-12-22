import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, StyleSheet, Switch, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Button, Card, Loading, Notice } from '@/components/ui';
import { useEnrollments } from '@/hooks/useEnrollments';
import { askReminderPermission, readReminderPrefs, reminderPermission, syncReminders, writeReminderPrefs, type ReminderPrefs } from '@/lib/reminders';
import { colors, palette, radius, spacing, type } from '@/lib/theme';

const OPTIONS: { key: keyof ReminderPrefs; title: string; text: string; color: string }[] = [
  { key: 'eve', title: 'Na véspera', text: 'Dia, hora, local e o que levar', color: palette.sun },
  { key: 'changes', title: 'Se algo mudar', text: 'Local, hora ou cancelamento, quando abres a app', color: palette.sky },
  { key: 'news', title: 'Novas limpezas', text: 'Nas praias onde já estiveste, quando abres a app', color: palette.green },
];

export default function RemindersScreen() {
  const [prefs, setPrefs] = useState<ReminderPrefs>();
  const [permission, setPermission] = useState<Awaited<ReturnType<typeof reminderPermission>>>();
  const { details } = useEnrollments();

  const check = useCallback(() => {
    void reminderPermission().then(setPermission);
  }, []);
  useFocusEffect(check);
  // Ao voltar das definições do iPhone.
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => listener.remove();
  }, [check]);
  useEffect(() => {
    void readReminderPrefs().then(setPrefs);
  }, []);

  async function toggle(key: keyof ReminderPrefs, value: boolean) {
    const next = { ...prefs!, [key]: value };
    setPrefs(next);
    await writeReminderPrefs(next);
    if (key !== 'eve') return;
    if (value && permission === 'unasked') {
      await askReminderPermission();
      check();
    }
    await syncReminders(details);
  }

  if (!prefs) return <Screen title="Avisos"><Loading /></Screen>;
  return (
    <Screen title="Avisos" contentStyle={{ gap: spacing.md }}>
      {OPTIONS.map(({ key, title, text, color }) => (
        <Card key={key} color={prefs[key] ? color : palette.neutral100} style={styles.card}>
          <View style={{ flex: 1 }}>
            <Text style={type.label}>{title}</Text>
            <Text style={type.small}>{text}</Text>
          </View>
          <Switch
            value={prefs[key]}
            onValueChange={(value) => void toggle(key, value)}
            trackColor={{ true: palette.brand600, false: palette.neutral600 }}
            ios_backgroundColor={palette.neutral600}
            thumbColor={palette.white}
            accessibilityLabel={title}
          />
        </Card>
      ))}
      {permission === 'denied' ? (
        <>
          <Notice icon="bell" tone="neutral" title="Os avisos estão desligados no telemóvel">
            Liga-os nas definições para receberes o lembrete na véspera.
          </Notice>
          <Button title="Abrir definições" onPress={() => void Linking.openSettings()} />
        </>
      ) : permission === 'unasked' && prefs.eve ? (
        <Button
          title="Permitir avisos"
          onPress={() =>
            void askReminderPermission().then(() => {
              check();
              void syncReminders(details);
            })
          }
        />
      ) : (
        <Text style={[type.small, { color: colors.textSoft }]}>O lembrete da véspera chega às 18:00, mesmo com a app fechada.</Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: 20, borderRadius: radius.card } });
