import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Text } from '@/components/Text';
import { keys, usePublicMap } from '@/api/queries';
import CampaignMap from '@/components/CampaignMap';
import { Badge, Button, Card, ErrorState, InfoRow, Loading, OfflineNotice } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useRefreshOnFocus } from '@/hooks/useRefresh';
import { openLogin } from '@/lib/authRedirect';
import { formatDate, statusInfo } from '@/lib/domain';
import { SPRING_SNAPPY } from '@/lib/motion';
import { colors, spacing } from '@/lib/theme';

export default function MapScreen() {
  const { profile } = useAuth();
  const signedIn = profile != null;
  const { data: map, error, isPending, refetch } = usePublicMap();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useRefreshOnFocus(keys.publicMap);

  if (isPending) return <Loading />;
  if (!map) return <ErrorState error={error} onRetry={() => void refetch()} />;

  // Sem escolha (ou se a praia escolhida saiu do mapa), mostramos a primeira.
  const { pins, beaches } = map;
  const idleBeach = beaches.find((b) => b.beachId === selectedId) ?? null;
  const selected = idleBeach ? null : (pins.find((p) => p.beachId === selectedId) ?? pins[0] ?? null);
  const status = selected ? statusInfo(selected.status) : null;
  const place = selected ?? idleBeach;
  const location = place ? [place.municipality, place.district].filter(Boolean).join(', ') : '';

  return (
    <View style={{ flex: 1 }}>
      <CampaignMap pins={pins} beaches={beaches} selectedId={place?.beachId ?? null} onSelect={setSelectedId} />

      <View style={styles.overlay} pointerEvents="box-none">
        <View style={styles.counter}>
          <Text style={styles.counterText}>
            {pins.length} {pins.length === 1 ? 'praia com campanha ativa' : 'praias com campanhas ativas'}
          </Text>
          <OfflineNotice />
        </View>

        {selected && status ? (
          // A chave muda com a praia: o cartão novo sobe com uma mola.
          <Animated.View
            key={selected.beachId}
            entering={FadeInDown.springify().damping(SPRING_SNAPPY.damping).stiffness(SPRING_SNAPPY.stiffness)}
          >
            <Card style={styles.sheet}>
              <Badge label={status.label} tone={status.tone} />
              <Text style={styles.title}>{selected.title}</Text>
              <InfoRow icon="location-outline" text={`${selected.beachName}${location ? ` · ${location}` : ''}`} />
              <InfoRow
                icon="calendar-outline"
                text={
                  selected.startDate === selected.endDate
                    ? formatDate(selected.startDate)
                    : `${formatDate(selected.startDate)} – ${formatDate(selected.endDate)}`
                }
              />
              {signedIn ? (
                <Button
                  title="Ver campanha"
                  icon="arrow-forward"
                  onPress={() => router.push(`/campaign/${selected.campaignId}`)}
                  style={{ marginTop: spacing.md }}
                />
              ) : (
                <>
                  {/* Sem sessão: inscrever-se leva ao login e, depois de entrar, abre a campanha. */}
                  <Button
                    title="Inscrever-me"
                    icon="hand-left-outline"
                    onPress={() => openLogin(`/campaign/${selected.campaignId}`)}
                    style={{ marginTop: spacing.md }}
                  />
                  <Text style={styles.hint}>Entra na tua conta para te inscreveres nesta campanha.</Text>
                </>
              )}
            </Card>
          </Animated.View>
        ) : idleBeach ? (
          <Card style={styles.sheet}>
            <Text style={styles.title}>{idleBeach.beachName}</Text>
            {location ? <InfoRow icon="location-outline" text={location} /> : null}
            <Text style={{ color: colors.textSoft }}>Sem campanhas ativas nesta praia.</Text>
          </Card>
        ) : (
          <Card style={styles.sheet}>
            <Text style={styles.title}>Sem campanhas ativas</Text>
            <Text style={{ color: colors.textSoft }}>Volta mais tarde para veres novas limpezas de praia.</Text>
          </Card>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'space-between', padding: spacing.lg },
  counter: {
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: 999,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  counterText: { color: colors.text, fontWeight: '600' },
  sheet: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 10, elevation: 4, gap: 2 },
  hint: { fontSize: 13, color: colors.textSoft, textAlign: 'center', marginTop: spacing.sm },
  title: { fontSize: 18, fontWeight: '600', color: colors.text, marginTop: spacing.sm, marginBottom: 2 },
});
