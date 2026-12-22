import Storage from 'expo-sqlite/kv-store';

// Preferências e pequenos registos deste telemóvel (nunca o token). No browser usa-se storage.web.ts.
export async function readValue<T>(key: string, fallback: T): Promise<T> {
  try {
    const text = await Storage.getItem(key);
    return text == null ? fallback : (JSON.parse(text) as T);
  } catch {
    return fallback;
  }
}

export async function writeValue(key: string, value: unknown): Promise<void> {
  await Storage.setItem(key, JSON.stringify(value)).catch(() => {});
}
