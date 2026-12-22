export async function readValue<T>(key: string, fallback: T): Promise<T> {
  const text = localStorage.getItem(key);
  return text == null ? fallback : (JSON.parse(text) as T);
}

export async function writeValue(key: string, value: unknown): Promise<void> {
  localStorage.setItem(key, JSON.stringify(value));
}
