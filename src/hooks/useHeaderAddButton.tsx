import { Ionicons } from '@expo/vector-icons';
import { router, useNavigation, type Href } from 'expo-router';
import { useLayoutEffect } from 'react';
import { Pressable, View } from 'react-native';
import { PresenceButton } from '@/components/PresenceButton';
import { useAuth } from '@/context/AuthContext';
import { canManage } from '@/lib/domain';
import { colors, spacing } from '@/lib/theme';

// Organizadores e administradores têm também um botão para criar, no cabeçalho do separador.
export function useHeaderAddButton(label: string, href: Href) {
  const { profile } = useAuth();
  const navigation = useNavigation();
  const allowed = canManage(profile);
  useLayoutEffect(() => {
    if (!allowed) return;
    navigation.setOptions({
      headerRight: () => (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
          <Pressable onPress={() => router.push(href)} hitSlop={10} accessibilityRole="button" accessibilityLabel={label}>
            <Ionicons name="add-circle" size={28} color={colors.primary} />
          </Pressable>
          <PresenceButton />
        </View>
      ),
    });
  }, [navigation, allowed, label, href]);
}
