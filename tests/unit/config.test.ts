// O endereço é decidido quando o módulo é carregado, por isso cada caso carrega-o de novo.
function apiUrl({ env, host, os = 'ios' }: { env?: string; host?: string; os?: string }): string {
  let url = '';
  jest.isolateModules(() => {
    jest.doMock('expo-constants', () => ({ __esModule: true, default: { expoConfig: host ? { hostUri: host } : null } }));
    jest.doMock('react-native', () => ({ Platform: { OS: os } }));
    if (env === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = env;
    url = jest.requireActual<typeof import('@/lib/config')>('@/lib/config').API_URL;
  });
  return url;
}

describe('endereço da API', () => {
  const before = process.env.EXPO_PUBLIC_API_URL;
  afterAll(() => {
    if (before === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = before;
  });

  it.each([
    ['usa o endereço configurado, sem a barra no fim', { env: 'https://api.mariva.pt/' }, 'https://api.mariva.pt'],
    ['no telemóvel, localhost é trocado pelo computador', { env: 'http://localhost:3000', host: '172.20.10.2:8081' }, 'http://172.20.10.2:3000'],
    ['sem configuração, usa o computador onde corre o Expo', { host: '192.168.1.5:8081' }, 'http://192.168.1.5:3000'],
    ['no simulador do iPhone', { host: 'localhost:8081' }, 'http://127.0.0.1:3000'],
    ['no emulador Android', { os: 'android' }, 'http://10.0.2.2:3000'],
  ])('%s', (_name, options, expected) => {
    expect(apiUrl(options)).toBe(expected);
  });
});
