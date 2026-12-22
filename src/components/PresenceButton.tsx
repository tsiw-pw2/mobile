import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable } from 'react-native';
import { palette } from '@/lib/theme';

// Atalho no cabeçalho dos separadores: abre o QR de presença (ou o leitor, para organizadores).
export function PresenceButton() {
  return (
    <Pressable
      onPress={() => router.push('/presence')}
      hitSlop={11}
      style={{ marginRight: 16 }}
      accessibilityRole="button"
      accessibilityLabel="Abrir presença por QR code"
    >
      <Ionicons name="qr-code-outline" size={22} color={palette.white} />
    </Pressable>
  );
}
