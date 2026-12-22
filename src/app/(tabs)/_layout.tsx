import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '@/components/TabBar';
import { useAuth } from '@/context/AuthContext';
import { canManage, roleOf } from '@/lib/domain';
import { colors } from '@/lib/theme';

export default function TabsLayout() {
  const { profile } = useAuth();
  const signedIn = profile != null;
  const admin = roleOf(profile) === 'admin';

  return (
    <Tabs
      // Visitantes só veem o mapa, sem barra.
      tabBar={(props) => (signedIn ? <TabBar {...props} /> : null)}
      screenOptions={{ headerShown: false, animation: 'none', sceneStyle: { backgroundColor: colors.background }, tabBarStyle: { backgroundColor: colors.background } }}
    >
      <Tabs.Protected guard={admin}>
        <Tabs.Screen name="dashboard" options={{ title: 'Resumo' }} />
      </Tabs.Protected>
      <Tabs.Protected guard={signedIn}>
        <Tabs.Screen name="campaigns" options={{ title: 'Campanhas' }} />
      </Tabs.Protected>
      <Tabs.Screen name="index" options={{ title: 'Praias' }} />
      <Tabs.Protected guard={signedIn && !canManage(profile)}>
        <Tabs.Screen name="impact" options={{ title: 'Impacto' }} />
      </Tabs.Protected>
      <Tabs.Protected guard={admin}>
        <Tabs.Screen name="people" options={{ title: 'Pessoas' }} />
      </Tabs.Protected>
      <Tabs.Protected guard={signedIn}>
        <Tabs.Screen name="profile" options={{ title: 'Perfil' }} />
      </Tabs.Protected>
    </Tabs>
  );
}
