import * as Location from 'expo-location';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView, useKeyboardState } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { keys, useParticipatingCampaigns, usePublicMap } from '@/api/queries';
import type { MapBeach, MapPin } from '@/api/types';
import { MiniAwning } from '@/components/Awning';
import CampaignMap, { type MapHandle } from '@/components/CampaignMap';
import { CampaignSheet } from '@/components/CampaignSheet';
import { DayCard } from '@/components/DayCard';
import { Icon, type IconName } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import { useTabBarSpace } from '@/components/TabBar';
import { ScreenHeader } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useTray } from '@/components/Tray';
import { Badge, Button, Card, EmptyState, IconButton, isOffline, Loading, OfflineNotice, SearchBar } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useAskLocation } from '@/hooks/useAskLocation';
import { usePullToRefresh, useRefreshOnFocus } from '@/hooks/useRefresh';
import { openLogin } from '@/lib/authRedirect';
import { canManage, errorMessage, freePlaces, placeLabel, plural, shortBeach, shortDay, vacanciesBadge } from '@/lib/domain';
import { openDirections } from '@/lib/share';
import { colors, CONTROL_HEIGHT, palette, radius, shadows, spacing, type } from '@/lib/theme';

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

export default function MapScreen() {
  const { profile } = useAuth();
  const signedIn = profile != null;
  const manages = canManage(profile);
  const insets = useSafeAreaInsets();
  const tabBar = useTabBarSpace();
  const navigation = useNavigation();
  const keyboardOpen = useKeyboardState((state) => state.isVisible);
  const tray = useTray();
  const askLocation = useAskLocation();
  // A lista abre também a partir de outros ecrãs ("Ver outras limpezas").
  const listView = useLocalSearchParams<{ view?: string }>().view === 'list';
  const { data: map, error, isPending, refetch } = usePublicMap();
  const mine = useParticipatingCampaigns({ enabled: signedIn }).data?.items;
  const mapRef = useRef<MapHandle>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [showsUser, setShowsUser] = useState(false);
  const { refreshing, onRefresh } = usePullToRefresh(refetch);
  useRefreshOnFocus(keys.publicMap);
  useRefreshOnFocus(keys.participating);

  const pins = useMemo(() => map?.pins ?? [], [map]);
  const beaches = useMemo(() => (map ? [...map.pins, ...map.beaches] : []), [map]);
  const active = useMemo(() => new Set(pins.map((p) => p.beachId)), [pins]);
  const enrolledCampaigns = useMemo(() => new Set(mine?.map((c) => c.id)), [mine]);
  const enrolled = useMemo(() => new Set(pins.filter((p) => enrolledCampaigns.has(p.campaignId)).map((p) => p.beachId)), [pins, enrolledCampaigns]);

  const pin = pins.find((p) => p.beachId === selectedId) ?? null;
  const idle = map?.beaches.find((b) => b.beachId === selectedId) ?? null;
  const bottom = signedIn ? tabBar + spacing.md : Math.max(insets.bottom, spacing.lg);

  // A folha e a pesquisa usam o fundo do ecrã; no mapa, a barra flutua sem faixa.
  const hidesBar = searching || (openId != null && !listView);
  useLayoutEffect(() => {
    navigation.setOptions({ tabBarStyle: hidesBar ? { display: 'none' } : listView ? { backgroundColor: colors.background } : {} });
  }, [navigation, hidesBar, listView]);

  function selectBeach(beachId: string | null, { move = false } = {}) {
    setSelectedId(beachId);
    setOpenId(null);
    const beach = beaches.find((b) => b.beachId === beachId);
    if (beach && move) mapRef.current?.moveTo(Number(beach.latitude), Number(beach.longitude));
  }

  function openFromList(item: MapBeach | MapPin, { sheet = false } = {}) {
    setSearching(false);
    setSearch('');
    router.setParams({ view: undefined });
    selectBeach(item.beachId, { move: true });
    if (sheet && 'campaignId' in item) setOpenId(item.campaignId);
  }

  async function locate() {
    if (!(await askLocation('Sem ela não conseguimos mostrar as praias à tua volta. Podes sempre procurar pelo nome da praia ou do concelho.'))) return;
    setShowsUser(true);
    try {
      const { coords } = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync());
      mapRef.current?.moveTo(coords.latitude, coords.longitude, 0.5);
    } catch {
      void tray.warn({ title: 'Não te encontrámos', message: 'Confirma que a localização do telemóvel está ligada.' });
    }
  }

  const results = useMemo(() => {
    const q = plain(search.trim());
    return beaches
      .filter((b) => !q || plain(`${b.beachName} ${b.municipality ?? ''} ${b.district ?? ''}`).includes(q))
      .sort((a, b) => Number(active.has(b.beachId)) - Number(active.has(a.beachId)) || a.beachName.localeCompare(b.beachName, 'pt'));
  }, [beaches, active, search]);

  // Uma campanha em várias praias aparece uma vez na lista.
  const campaigns = useMemo(() => [...new Map(pins.map((p) => [p.campaignId, p])).values()].sort((a, b) => a.startDate.localeCompare(b.startDate)), [pins]);

  const searchRow = (
    <View style={styles.searchRow}>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Praia ou concelho" autoFocus={searching} onFocus={() => setSearching(true)} />
      {searching ? (
        <IconButton icon="chevron-down" label="Fechar pesquisa" size={CONTROL_HEIGHT} elevated onPress={() => setSearching(false)} />
      ) : (
        <IconButton
          icon={listView ? 'map' : 'list'}
          label={listView ? 'Ver no mapa' : 'Ver em lista'}
          size={CONTROL_HEIGHT}
          elevated
          onPress={() => {
            setOpenId(null);
            router.setParams({ view: listView ? undefined : 'list' });
          }}
        />
      )}
    </View>
  );

  const signIn = signedIn ? null : <Button title="Entrar" small onPress={() => openLogin()} />;

  if (searching) {
    return (
      <KeyboardAvoidingView behavior="padding" style={[styles.page, { paddingTop: insets.top + spacing.sm }]}>
        <ScreenHeader title="Procurar praia" leading="none" />
        <FlatList
          data={results}
          keyExtractor={(b) => b.beachId}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListEmptyComponent={<EmptyState title="Nenhuma praia encontrada" message="Experimenta outro nome ou concelho." />}
          renderItem={({ item }) => <BeachResult beach={item} count={'campaignsCount' in item ? (item as MapPin).campaignsCount : 0} onPress={() => openFromList(item)} />}
        />
        <View style={{ padding: spacing.lg, paddingBottom: keyboardOpen ? spacing.md : Math.max(insets.bottom, spacing.lg) }}>{searchRow}</View>
      </KeyboardAvoidingView>
    );
  }

  if (listView) {
    return (
      <View style={[styles.page, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.listHeader}>
          <Text style={type.title} accessibilityRole="header">
            Limpezas
          </Text>
          {signIn}
        </View>
        <FlatList
          data={campaigns}
          keyExtractor={(p) => p.campaignId}
          contentContainerStyle={[styles.list, { paddingBottom: bottom + CONTROL_HEIGHT + spacing.xl }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListHeaderComponent={<OfflineNotice />}
          ListEmptyComponent={
            error && !map ? (
              <EmptyState mood="sad" title="Sem ligação" message="Não conseguimos mostrar as limpezas." action={{ title: 'Tentar outra vez', onPress: () => void refetch() }} />
            ) : isPending ? (
              <Loading />
            ) : (
              <EmptyState title="Ainda não há limpezas marcadas" message="Volta em breve ou explora as praias." />
            )
          }
          renderItem={({ item }) => <CampaignItem pin={item} enrolled={enrolledCampaigns.has(item.campaignId)} onPress={() => openFromList(item, { sheet: true })} />}
        />
        <View style={[styles.bottom, { bottom }]}>{searchRow}</View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <CampaignMap ref={mapRef} beaches={beaches} active={active} enrolled={enrolled} selectedId={selectedId} showsUser={showsUser} onSelect={selectBeach} />

      <View style={[styles.top, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
        {pin || idle ? <IconButton icon="chevron-left" label="Voltar ao mapa todo" elevated onPress={() => selectBeach(null)} /> : null}
        <View style={{ flex: 1 }} pointerEvents="none">
          <Text style={type.title} accessibilityRole="header">
            Praias
          </Text>
        </View>
        {signIn}
        {manages ? <IconButton icon="plus" label="Nova praia" elevated onPress={() => router.push('/beach/new')} /> : null}
      </View>

      <View style={[styles.bottom, { bottom }]} pointerEvents="box-none">
        <IconButton icon="locate" label="Ir para a minha localização" elevated onPress={() => void locate()} style={{ alignSelf: 'flex-end' }} />
        <OfflineNotice />
        {isPending ? (
          <StatusCard icon="clock" title="A procurar limpezas..." text="Só um momento." />
        ) : !map ? (
          <StatusCard icon="wifi-off" title={isOffline(error) ? 'Sem ligação' : 'Algo correu mal'} text={isOffline(error) ? 'Não conseguimos mostrar as praias.' : errorMessage(error)}>
            <Button title="Tentar outra vez" variant="secondary" small onPress={() => void refetch()} style={{ alignSelf: 'flex-start' }} />
          </StatusCard>
        ) : pin ? (
          <PinBar pin={pin} enrolled={enrolledCampaigns.has(pin.campaignId)} manages={manages} onPress={() => setOpenId(pin.campaignId)} />
        ) : idle ? (
          <IdleBeachCard beach={idle} manages={manages} />
        ) : (
          <>
            {pins.length === 0 ? <StatusCard icon="calendar" title="Ainda não há limpezas marcadas" text="Volta em breve ou explora as praias." /> : null}
            <DayCard pins={pins} onSelectBeach={(id) => selectBeach(id, { move: true })} />
          </>
        )}
        {searchRow}
      </View>

      {pin && openId ? (
        <CampaignSheet key={pin.beachId} pin={pin} campaignId={openId} registered={enrolledCampaigns.has(openId)} onOpenCampaign={setOpenId} onClose={() => setOpenId(null)} />
      ) : null}
    </View>
  );
}

function BeachResult({ beach, count, onPress }: { beach: MapBeach; count: number; onPress: () => void }) {
  return (
    <Card onPress={onPress} label={beach.beachName} style={styles.row}>
      <MiniAwning name={beach.beachName} size={44} />
      <View style={{ flex: 1 }}>
        <Text style={type.bodyMedium}>{beach.beachName}</Text>
        <Text style={styles.soft}>{placeLabel(beach)}</Text>
      </View>
      <Text style={[type.smallMedium, { color: count > 0 ? colors.link : colors.textSoft }]}>{count > 0 ? plural(count, 'limpeza', 'limpezas') : 'Sem limpezas'}</Text>
    </Card>
  );
}

function CampaignItem({ pin, enrolled, onPress }: { pin: MapPin; enrolled: boolean; onPress: () => void }) {
  const badge = enrolled ? { label: 'Inscrito', tone: 'green' as const } : vacanciesBadge(pin);
  return (
    <Card onPress={onPress} label={pin.title} style={[styles.row, { alignItems: 'flex-start' }]}>
      <MiniAwning name={pin.beachName} size={64} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.smallMedium, { color: colors.link }]}>{[shortDay(pin.startDate), pin.meetingTime].filter(Boolean).join(', ')}</Text>
        <Text style={type.label}>{pin.title}</Text>
        <Text style={styles.soft}>
          {pin.beachName}, {placeLabel(pin)}
        </Text>
        <Badge {...badge} style={{ marginTop: spacing.xs }} />
      </View>
    </Card>
  );
}

function EditBeachButton({ beach }: { beach: MapBeach }) {
  return <IconButton icon="pencil" label={`Editar ${beach.beachName}`} onPress={() => router.push(`/beach/${beach.beachId}`)} />;
}

function PinBar({ pin, enrolled, manages, onPress }: { pin: MapPin; enrolled: boolean; manages: boolean; onPress: () => void }) {
  const free = freePlaces(pin);
  const detail = enrolled ? pin.meetingTime : free == null ? pin.meetingTime : free === 0 ? 'lotada' : plural(free, 'vaga', 'vagas');
  return (
    // O lápis fica ao lado, e não dentro, do botão que abre a limpeza: assim o leitor de ecrã chega aos dois.
    <View style={styles.bar}>
      <PressableScale onPress={onPress} pressedScale={0.98} accessibilityRole="button" accessibilityLabel={`${pin.title}. Ver a limpeza`} style={styles.barMain}>
        <MiniAwning name={pin.beachName} size={34} />
        <View style={{ flex: 1 }}>
          <Text style={type.bodyMedium} numberOfLines={1}>
            {shortBeach(pin.beachName)}
          </Text>
          <Text style={styles.soft}>{[shortDay(pin.startDate), detail].filter(Boolean).join(', ')}</Text>
        </View>
      </PressableScale>
      {manages ? <EditBeachButton beach={pin} /> : null}
      {enrolled ? (
        <Badge label="Inscrito" tone="green" />
      ) : (
        <Pressable onPress={onPress} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.go}>
            <Icon name="chevron-right" size={20} color={palette.white} />
          </View>
        </Pressable>
      )}
    </View>
  );
}

function IdleBeachCard({ beach, manages }: { beach: MapBeach; manages: boolean }) {
  return (
    <View style={styles.floating}>
      <View style={styles.row}>
        <MiniAwning name={beach.beachName} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={type.label}>{beach.beachName}</Text>
          <Text style={styles.soft}>{placeLabel(beach)}</Text>
        </View>
        {manages ? <EditBeachButton beach={beach} /> : null}
        <IconButton icon="navigation" label="Como chegar" onPress={() => void openDirections(beach)} />
      </View>
      {manages ? (
        <Button title="Criar limpeza aqui" onPress={() => router.push({ pathname: '/campaign/new', params: { beach: beach.beachId } })} />
      ) : (
        <Text style={type.small}>Ainda não há limpezas marcadas nesta praia.</Text>
      )}
    </View>
  );
}

function StatusCard({ icon, title, text, children }: { icon: IconName; title: string; text: string; children?: React.ReactNode }) {
  return (
    <View style={[styles.floating, { flexDirection: 'row' }]}>
      <Icon name={icon} size={22} />
      <View style={{ flex: 1, gap: 2 }} accessibilityLiveRegion="polite">
        <Text style={type.bodyMedium}>{title}</Text>
        <Text style={styles.soft}>{text}</Text>
        {children ? <View style={{ marginTop: spacing.md }}>{children}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: palette.white },
  top: { position: 'absolute', left: spacing.lg, right: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  bottom: { position: 'absolute', left: spacing.lg, right: spacing.lg, gap: spacing.md },
  searchRow: { flexDirection: 'row', gap: spacing.sm },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  list: { flexGrow: 1, gap: spacing.sm, paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  soft: { ...type.small, color: colors.textSoft },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 72,
    paddingLeft: spacing.xl,
    paddingRight: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 36,
    backgroundColor: palette.white,
    boxShadow: shadows.elevated,
  },
  barMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56 },
  go: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.neutral900 },
  floating: { gap: spacing.lg, padding: spacing.lg, borderRadius: radius.card, borderCurve: 'continuous', backgroundColor: palette.white, boxShadow: shadows.elevated },
});
