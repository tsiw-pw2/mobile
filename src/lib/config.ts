import Constants from 'expo-constants';
import { Platform } from 'react-native';

const API_PORT = 3000;

// Endereço do computador onde corre o Metro (ex.: "172.20.10.2:8081"), conhecido pelo Expo Go.
// A API corre na mesma máquina, por isso usamos esse IP com a porta da API.
function devMachineHost(): string | null {
  const hostUri = Constants.expoConfig?.hostUri ?? null;
  const host = hostUri?.split(':')[0] ?? null;
  return host && !isLoopback(host) ? host : null;
}

function isLoopback(host: string): boolean {
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  const machine = devMachineHost();

  if (fromEnv) {
    // Num telemóvel, localhost é o próprio telemóvel: preferimos o IP do computador.
    const envHost = fromEnv.replace(/^https?:\/\//, '').split(/[:/]/)[0];
    if (!(isLoopback(envHost) && machine)) return fromEnv;
  }

  if (machine) return `http://${machine}:${API_PORT}`;
  // Emulador Android acede ao computador via 10.0.2.2; iOS simulador e web usam 127.0.0.1.
  if (Platform.OS === 'android') return `http://10.0.2.2:${API_PORT}`;
  return `http://127.0.0.1:${API_PORT}`;
}

export const API_URL = resolveApiUrl().replace(/\/+$/, '');
