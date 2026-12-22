import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAllBeaches, useCreateCampaign } from '@/api/queries';
import type { CampaignStatusKey } from '@/api/types';
import { Button, Chip, Field } from '@/components/ui';
import { CAMPAIGN_STATUSES, DISTRICTS, districtCodeFromLabel, errorMessage } from '@/lib/domain';
import { colors, spacing } from '@/lib/theme';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

export default function NewCampaignScreen() {
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [meetingTime, setMeetingTime] = useState('09:00');
  const [information, setInformation] = useState('');
  const [status, setStatus] = useState<CampaignStatusKey>('aberta_inscricoes');
  const [district, setDistrict] = useState<string | null>(null);
  const [beachIds, setBeachIds] = useState<string[]>([]);
  const beachesQuery = useAllBeaches();
  const allBeaches = beachesQuery.data?.items;
  const create = useCreateCampaign();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  // A API exige que todas as praias pertençam ao distrito da campanha.
  const districtsWithBeaches = useMemo(() => {
    const codes = new Set(allBeaches?.map((b) => districtCodeFromLabel(b.district)));
    return DISTRICTS.filter((d) => codes.has(d.code));
  }, [allBeaches]);

  const beachesInDistrict = useMemo(
    () => (allBeaches ?? []).filter((b) => districtCodeFromLabel(b.district) === district),
    [allBeaches, district],
  );

  function toggleBeach(id: string) {
    setBeachIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }

  function validate() {
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = 'Indica um título.';
    if (!ISO_DATE.test(startDate)) next.startDate = 'Usa o formato AAAA-MM-DD.';
    if (endDate && !ISO_DATE.test(endDate)) next.endDate = 'Usa o formato AAAA-MM-DD.';
    if (endDate && ISO_DATE.test(startDate) && endDate < startDate) next.endDate = 'A data de fim deve ser posterior ao início.';
    if (!TIME.test(meetingTime)) next.meetingTime = 'Usa o formato HH:MM.';
    if (!district) next.district = 'Escolhe o distrito.';
    if (beachIds.length === 0) next.beaches = 'Escolhe pelo menos uma praia.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit() {
    if (!validate()) return;
    setFormError(null);
    try {
      const created = await create.mutateAsync({
        title: title.trim(),
        startDate,
        endDate: endDate || startDate,
        meetingTime,
        status,
        information: information.trim(),
        district: district!,
        beachIds,
      });
      router.replace(`/campaign/${created.id}`);
    } catch (e) {
      setFormError(errorMessage(e));
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Field label="Título" value={title} onChangeText={setTitle} error={errors.title} placeholder="Limpeza de Verão — Matosinhos" />
        <View style={styles.inline}>
          <View style={{ flex: 1 }}>
            <Field label="Início" value={startDate} onChangeText={setStartDate} error={errors.startDate} placeholder="2027-06-15" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Fim" value={endDate} onChangeText={setEndDate} error={errors.endDate} placeholder="Opcional" />
          </View>
        </View>
        <Field label="Hora de encontro" value={meetingTime} onChangeText={setMeetingTime} error={errors.meetingTime} placeholder="09:00" />
        <Field
          label="Informação / local de encontro"
          value={information}
          onChangeText={setInformation}
          multiline
          placeholder="Ponto de encontro junto ao nadador-salvador…"
        />

        <Text style={styles.label}>Estado inicial</Text>
        <View style={styles.chips}>
          {CAMPAIGN_STATUSES.filter((s) => s.key !== 'concluida' && s.key !== 'cancelada').map((s) => (
            <Chip key={s.key} label={s.label} selected={status === s.key} onPress={() => setStatus(s.key)} />
          ))}
        </View>

        <Text style={styles.label}>Distrito</Text>
        {beachesQuery.isPending ? <ActivityIndicator style={{ marginBottom: spacing.lg }} /> : null}
        {beachesQuery.isError && !allBeaches ? (
          <>
            <Text style={styles.error}>{errorMessage(beachesQuery.error)}</Text>
            <Button title="Tentar novamente" small variant="secondary" onPress={() => void beachesQuery.refetch()} style={{ marginBottom: spacing.lg }} />
          </>
        ) : null}
        <View style={styles.chips}>
          {districtsWithBeaches.map((d) => (
            <Chip
              key={d.code}
              label={d.label}
              selected={district === d.code}
              onPress={() => {
                setDistrict(d.code);
                setBeachIds([]);
              }}
            />
          ))}
        </View>
        {errors.district ? <Text style={styles.error}>{errors.district}</Text> : null}

        {district ? (
          <>
            <Text style={styles.label}>Praias</Text>
            <View style={styles.chips}>
              {beachesInDistrict.map((b) => (
                <Chip key={b.id} label={`${b.name} (${b.municipality})`} selected={beachIds.includes(b.id)} onPress={() => toggleBeach(b.id)} />
              ))}
            </View>
          </>
        ) : null}
        {errors.beaches ? <Text style={styles.error}>{errors.beaches}</Text> : null}

        {formError ? <Text style={[styles.error, { textAlign: 'center' }]}>{formError}</Text> : null}
        <Button title="Criar campanha" icon="add" onPress={submit} loading={create.isPending} style={{ marginTop: spacing.lg }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: 48 },
  inline: { flexDirection: 'row', gap: spacing.md },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  error: { color: colors.danger, fontSize: 13, marginBottom: spacing.md },
});
