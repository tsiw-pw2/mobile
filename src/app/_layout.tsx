import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import * as Haptics from 'expo-haptics';
import { router, Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { StatusBar } from 'expo-status-bar';
import { queryClient } from '@/api/queryClient';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { useTwist } from '@/hooks/useTwist';
import { consumePendingRedirect } from '@/lib/authRedirect';
import { canManage } from '@/lib/domain';
import { TrayProvider, useTray } from '@/components/Tray';
import { PendingSync } from '@/components/PendingSync';
import { BrandSplash } from '@/components/BrandSplash';
import { colors, fonts, palette } from '@/lib/theme';

// Mantém o splash nativo até o splash animado (BrandSplash) estar desenhado por cima.
void SplashScreen.preventAutoHideAsync();

// Inter com os quatro pesos usados no web, registada como uma só família (SDK 58+).
const INTER_FAMILY = [
  {
    fontFamily: fonts.family,
    fontDefinitions: [
      { path: Inter_400Regular, weight: 400 as const },
      { path: Inter_500Medium, weight: 500 as const },
      { path: Inter_600SemiBold, weight: 600 as const },
      { path: Inter_700Bold, weight: 700 as const },
    ],
  },
];

// Cabeçalho escuro como o AppHeader do web.
const darkHeader = {
  headerStyle: { backgroundColor: colors.chrome },
  headerTintColor: palette.white,
  headerTitleStyle: { fontFamily: fonts.family, fontWeight: '600' as const, fontSize: 16, color: palette.white },
  headerShadowVisible: false,
};

// Ecrãs públicos (login/registo) em fundo branco, como o PublicPageShell.
const lightHeader = {
  headerStyle: { backgroundColor: palette.white },
  headerTintColor: palette.neutral950,
  headerTitleStyle: { fontFamily: fonts.family, fontWeight: '600' as const, fontSize: 16, color: palette.neutral950 },
  headerShadowVisible: false,
};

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

// Depois de iniciar sessão, abrir o ecrã que o visitante queria (ex.: a campanha onde se ia inscrever).
// Só navegamos depois de o Stack.Protected ter retirado o login/registo; antes disso, o redirecionamento
// automático do guard sobrepunha-se ao push e a app ficava na página inicial.
function AfterLoginRedirect({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const onAuthPage = pathname === '/login' || pathname === '/register';
  useEffect(() => {
    if (!signedIn || onAuthPage) return;
    const target = consumePendingRedirect();
    if (target) router.push(target);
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
  const pathname = usePathname();
  const onPublicPage = pathname === '/login' || pathname === '/register';
  return (
    <>
      <StatusBar style={onPublicPage ? 'dark' : 'light'} />
      <Stack
        screenOptions={{
          ...darkHeader,
          contentStyle: { backgroundColor: colors.background },
          headerBackTitle: 'Voltar',
          // Sem transições entre páginas.
          animation: 'none',
        }}
      >
        {/* Página inicial (mapa) acessível sem sessão iniciada. */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false, contentStyle: { backgroundColor: colors.chrome } }} />
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={{ ...lightHeader, title: '' }} />
          <Stack.Screen name="register" options={{ ...lightHeader, title: 'Criar conta' }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="campaign/[id]/index" options={{ title: 'Campanha' }} />
          <Stack.Screen name="campaign/[id]/collect" options={{ ...lightHeader, title: 'Registar recolha', presentation: 'modal' }} />
          <Stack.Screen name="campaign/[id]/edit" options={{ ...lightHeader, title: 'Editar campanha', presentation: 'modal' }} />
          <Stack.Protected guard={canManage(profile)}>
            {/* Não são modais: o painel de confirmação não abre por cima de um modal no iPhone. */}
            <Stack.Screen name="beach/new" options={{ title: 'Nova praia' }} />
            <Stack.Screen name="beach/[id]" options={{ title: 'Editar praia' }} />
            <Stack.Screen name="campaign/new" options={{ ...lightHeader, title: 'Nova campanha', presentation: 'modal' }} />
          </Stack.Protected>
          <Stack.Screen name="profile/edit" options={{ title: 'Editar perfil' }} />
          <Stack.Screen name="profile/impact" options={{ title: 'O meu impacto' }} />
          <Stack.Screen name="profile/pending" options={{ title: 'Recolhas por enviar' }} />
          <Stack.Screen name="profile/password" options={{ title: 'Alterar palavra-passe' }} />
          <Stack.Screen name="presence/index" options={{ title: 'Presença' }} />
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
