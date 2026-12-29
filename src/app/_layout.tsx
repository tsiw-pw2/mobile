import {
  Inter_400Regular,
  Inter_500Medium,
} from '@expo-google-fonts/inter';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import * as Haptics from 'expo-haptics';
import { router, Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { Platform, View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { StatusBar } from 'expo-status-bar';
import { queryClient } from '@/api/queryClient';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { useTwist } from '@/hooks/useTwist';
import { consumePendingRedirect } from '@/lib/authRedirect';
import { canManage, roleOf } from '@/lib/domain';
import { TrayProvider, useTray } from '@/components/Tray';
import { PendingSync } from '@/components/PendingSync';
import { ReminderSync } from '@/components/ReminderSync';
import { BrandSplash } from '@/components/BrandSplash';
import { colors, fonts } from '@/lib/theme';

// Mantém o splash nativo até o splash animado (BrandSplash) estar desenhado por cima.
void SplashScreen.preventAutoHideAsync();

// Inter registada como uma só família (SDK 58+).
const INTER_FAMILY = [
  {
    fontFamily: fonts.family,
    fontDefinitions: [
      { path: Inter_400Regular, weight: 400 as const },
      { path: Inter_500Medium, weight: 500 as const },
    ],
  },
];

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { ready, profile } = useAuth();
  if (!ready || !fontsReady) return null;

  const signedIn = profile != null;
  return (
    <>
      <TwistToPresence enabled={signedIn} />
      <AfterLoginRedirect signedIn={signedIn} />
      <SessionExpiredNotice />
      {profile ? <PendingSync userId={profile.id} /> : null}
      {profile ? <ReminderSync /> : null}
      <Navigator signedIn={signedIn} />
    </>
  );
}

// Rodar o pulso duas vezes (com sessão iniciada) abre o ecrã de presença com o QR / leitor.
// Não usamos o abanar porque no Expo Go abre o menu de programador.
function TwistToPresence({ enabled }: { enabled: boolean }) {
  const pathname = usePathname();
  const onPresence = pathname.startsWith('/presence');
  useTwist(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.push('/presence');
  }, enabled && !onPresence);
  return null;
}

// No browser, retirar o login recua no histórico, e esse recuo chega cerca de 100 ms depois: antes disso, fechava o ecrã aberto.
const HISTORY_SETTLE_MS = Platform.OS === 'web' ? 300 : 0;

// Depois de iniciar sessão, abrir o ecrã que o visitante queria (ex.: a campanha onde se ia inscrever).
// Só navegamos depois de o Stack.Protected ter retirado o login/registo; antes disso, o redirecionamento
// automático do guard sobrepunha-se ao push e a app ficava na página inicial.
function AfterLoginRedirect({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const onAuthPage = pathname === '/login' || pathname === '/register' || pathname === '/recover';
  useEffect(() => {
    if (!signedIn || onAuthPage) return;
    const timer = setTimeout(() => {
      const target = consumePendingRedirect();
      if (target) router.push(target);
    }, HISTORY_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [signedIn, onAuthPage]);
  return null;
}

// Sessão recusada pela API: explicar porque é que a conta fechou e levar ao login.
function SessionExpiredNotice() {
  const { sessionExpired, clearSessionExpired } = useAuth();
  const tray = useTray();
  useEffect(() => {
    if (!sessionExpired) return;
    // Esperar que os ecrãs da conta fechem: o iPhone não abre o painel enquanto outro modal está a sair.
    const timer = setTimeout(() => {
      clearSessionExpired();
      void tray
        .warn({ title: 'A tua sessão terminou', message: 'Inicia sessão novamente para continuares.' })
        .then(() => router.push('/login'));
    }, 600);
    return () => clearTimeout(timer);
  }, [sessionExpired, clearSessionExpired, tray]);
  return null;
}

function Navigator({ signedIn }: { signedIn: boolean }) {
  const { profile } = useAuth();
  return (
    <>
      <StatusBar style="dark" />
      {/* Cada ecrã desenha o seu topo (components/Screen.tsx). As sub-rotas entram pela direita e saem
          para a direita, como no iOS; entre separadores não há animação. */}
      <Stack screenOptions={{ headerShown: false, animation: 'ios_from_right', contentStyle: { backgroundColor: colors.background } }}>
        {/* O mapa e o registo são públicos. O registo continua aberto depois de criar a conta, para fazer a inscrição. */}
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="register" />
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" />
          <Stack.Screen name="recover" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="campaign/[id]/index" />
          <Stack.Screen name="campaign/[id]/result" />
          <Stack.Screen name="campaign/[id]/postcard" />
          <Stack.Screen name="campaign/[id]/story" />
          <Stack.Screen name="presence/index" />
          <Stack.Screen name="reminders" />
          <Stack.Screen name="year" />
          <Stack.Screen name="profile/edit" />
          <Stack.Screen name="profile/impact" />
          <Stack.Screen name="profile/cleanups" />
          <Stack.Screen name="profile/pending" />
          <Stack.Screen name="profile/password" />
          <Stack.Screen name="profile/reminders" />
          <Stack.Screen name="profile/organize" />
          <Stack.Screen name="profile/delete" />
          <Stack.Protected guard={canManage(profile)}>
            <Stack.Screen name="profile/entity" />
            <Stack.Screen name="numbers" />
            <Stack.Screen name="beach/new" />
            <Stack.Screen name="beach/[id]" />
            <Stack.Screen name="campaign/new" />
            <Stack.Screen name="campaign/[id]/edit" />
            <Stack.Screen name="campaign/[id]/published" />
            <Stack.Screen name="campaign/[id]/day" />
            <Stack.Screen name="campaign/[id]/checkin" />
            <Stack.Screen name="campaign/[id]/people" />
            <Stack.Screen name="campaign/[id]/collect" />
            <Stack.Screen name="campaign/[id]/summary" />
          </Stack.Protected>
          <Stack.Protected guard={roleOf(profile) === 'admin'}>
            {/* Aqui, deslizar para a direita aprova: não pode também voltar atrás. */}
            <Stack.Screen name="requests" options={{ gestureEnabled: false }} />
            <Stack.Screen name="people/[id]/index" />
            <Stack.Screen name="people/[id]/block" />
            <Stack.Screen name="people/[id]/campaigns" />
          </Stack.Protected>
        </Stack.Protected>
      </Stack>
    </>
  );
}

// Splash animado por cima da app até a sessão e as fontes estarem prontas.
function SplashGate({ fontsReady }: { fontsReady: boolean }) {
  const { ready } = useAuth();
  return <BrandSplash ready={ready && fontsReady} onShown={() => SplashScreen.hide()} />;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(INTER_FAMILY);
  const fontsReady = fontsLoaded || fontError != null;

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <View style={{ flex: 1, backgroundColor: colors.background }}>
          <KeyboardProvider>
            <TrayProvider>
              <RootNavigator fontsReady={fontsReady} />
            </TrayProvider>
          </KeyboardProvider>
          <SplashGate fontsReady={fontsReady} />
        </View>
      </AuthProvider>
    </QueryClientProvider>
  );
}
