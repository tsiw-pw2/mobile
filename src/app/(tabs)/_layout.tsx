import { Tabs } from 'expo-router/js-tabs';
import type { ReactElement } from 'react';
import { Pressable, StyleSheet, View, type ColorValue } from 'react-native';
import { BeachesIcon, CampaignsIcon, DashboardIcon, MapIcon, SettingsIcon } from '@/components/NavIcons';
import { Text } from '@/components/Text';
import { PresenceButton } from '@/components/PresenceButton';
import { LogoMark } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { openLogin } from '@/lib/authRedirect';
import { canManage } from '@/lib/domain';
import { colors, fonts, palette, radius } from '@/lib/theme';

type NavIcon = (props: { color: string; size?: number }) => ReactElement;

// Só o ícone: a pílula ativa (fundo white/8) é o próprio botão da aba, como no MobileBottomNav do web.
function tabIcon(Icon: NavIcon) {
  const render = ({ color }: { color: ColorValue }) => <Icon color={color as string} size={22} />;
  render.displayName = 'TabIcon';
  return render;
}

export default function TabsLayout() {
  const { profile } = useAuth();
  const signedIn = profile != null;

  return (
    <Tabs
      // Painel branco arredondado sobre a moldura escura (App.vue: main rounded-2xl bg-white).
      screenLayout={({ children }) => <View style={styles.panel}>{children}</View>}
      screenOptions={{
        headerStyle: { backgroundColor: colors.chrome },
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerTitleStyle: { fontFamily: fonts.family, fontWeight: '600', fontSize: 16, color: palette.white },
        headerLeft: () => (
          <View style={styles.logo}>
            <LogoMark size={26} />
          </View>
        ),
        // Com sessão: atalho para a presença. Sem sessão: botão para entrar.
        headerRight: signedIn
          ? () => <PresenceButton />
          : () => (
              <Pressable onPress={() => openLogin()} hitSlop={10} style={styles.signIn} accessibilityRole="button">
                <Text style={styles.signInText}>Entrar</Text>
              </Pressable>
            ),
        // O ecrã novo entra do lado do separador escolhido.
        animation: 'shift',
        tabBarShowLabel: false,
        tabBarActiveTintColor: palette.white,
        tabBarInactiveTintColor: colors.chromeMuted,
        tabBarActiveBackgroundColor: 'rgba(255, 255, 255, 0.08)',
        tabBarItemStyle: styles.tabItem,
        // Visitantes só veem o mapa, por isso a barra de separadores fica escondida.
        tabBarStyle: signedIn ? styles.tabBar : { display: 'none' },
        sceneStyle: { backgroundColor: colors.chrome },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Mapa', tabBarIcon: tabIcon(MapIcon) }} />
      <Tabs.Protected guard={signedIn}>
        <Tabs.Screen name="campaigns" options={{ title: 'Campanhas', tabBarIcon: tabIcon(CampaignsIcon) }} />
        <Tabs.Screen name="beaches" options={{ title: 'Praias', tabBarIcon: tabIcon(BeachesIcon) }} />
        <Tabs.Protected guard={canManage(profile)}>
          <Tabs.Screen name="dashboard" options={{ title: 'Dashboard', tabBarIcon: tabIcon(DashboardIcon) }} />
        </Tabs.Protected>
        <Tabs.Screen name="profile" options={{ title: 'Perfil', tabBarIcon: tabIcon(SettingsIcon) }} />
      </Tabs.Protected>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  logo: { paddingLeft: 16, paddingRight: 4 },
  signIn: {
    marginRight: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: palette.white,
  },
  signInText: { fontSize: 14, fontWeight: '600', color: palette.neutral950 },
  tabBar: {
    backgroundColor: colors.chrome,
    borderTopColor: colors.chromeBorder,
    paddingHorizontal: 4,
    paddingTop: 4,
  },
  // MobileBottomNav: px-0.5 py-1 por item, pílula rounded-lg
  tabItem: { marginHorizontal: 2, marginVertical: 4, borderRadius: radius.sm, overflow: 'hidden' },
  panel: {
    flex: 1,
    backgroundColor: palette.white,
    // Sem margens laterais: o rebordo do telemóvel faz de moldura.
    marginTop: 12,
    marginBottom: 8,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
});
