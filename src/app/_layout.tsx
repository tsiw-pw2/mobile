import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import * as Haptics from 'expo-haptics';
import { router, Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { useTwist } from '@/hooks/useTwist';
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

function Navigator({ signedIn }: { signedIn: boolean }) {
  return (
    <>
      <StatusBar style={signedIn ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          ...darkHeader,
          contentStyle: { backgroundColor: colors.background },
          headerBackTitle: 'Voltar',
        }}
      >
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="register" options={{ ...lightHeader, title: 'Criar conta' }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, contentStyle: { backgroundColor: colors.chrome } }} />
          <Stack.Screen name="campaign/[id]/index" options={{ title: 'Campanha' }} />
          <Stack.Screen name="campaign/[id]/collect" options={{ ...lightHeader, title: 'Registar recolha', presentation: 'modal' }} />
          <Stack.Screen name="campaign/new" options={{ ...lightHeader, title: 'Nova campanha', presentation: 'modal' }} />
          <Stack.Screen name="profile/edit" options={{ title: 'Editar perfil' }} />
          <Stack.Screen name="profile/password" options={{ title: 'Alterar palavra-passe' }} />
          <Stack.Screen name="presence/index" options={{ title: 'Presença' }} />
          <Stack.Screen name="presence/setup" options={{ title: 'Toque duplo atrás' }} />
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
    <AuthProvider>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <RootNavigator fontsReady={fontsReady} />
        <SplashGate fontsReady={fontsReady} />
      </View>
    </AuthProvider>
  );
}
