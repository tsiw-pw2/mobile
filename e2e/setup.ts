import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { ACCOUNTS, API_PORT, API_URL, APP_PORT, DB_NAME, TMP, TOKENS } from './env';

const MOBILE = path.join(__dirname, '..');
const API = path.join(MOBILE, '..', 'api');
const WEB = path.join(TMP, `web-${API_PORT}`);
const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };

// Prepara tudo antes dos testes e devolve a função que desliga o que ligou.
export default async function setup() {
  if (!/_(e2e|test)/.test(DB_NAME)) throw new Error(`A base de dados "${DB_NAME}" não é de testes.`);
  fs.mkdirSync(TMP, { recursive: true });
  const env = { ...readEnv(path.join(API, '.env')), ...process.env, DB_NAME, PORT: String(API_PORT), HOST: '127.0.0.1', NODE_ENV: 'test', RATE_LIMIT_TEST_FACTOR: '20' } as NodeJS.ProcessEnv;

  await createDatabase(env);
  for (const script of ['reset-test-data.mjs', 'seed-test-data.mjs']) execFileSync('node', [`scripts/${script}`], { cwd: API, env, stdio: ['ignore', 'ignore', 'inherit'] });
  if (!process.env.E2E_SKIP_BUILD || !fs.existsSync(WEB)) {
    execFileSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', WEB], { cwd: MOBILE, env: { ...process.env, EXPO_PUBLIC_API_URL: API_URL }, stdio: ['ignore', 'ignore', 'inherit'] });
  }

  const api = spawn('node', ['app.js'], { cwd: API, env, stdio: ['ignore', 'ignore', 'inherit'] });
  const app = serveApp();
  try {
    await waitForApi(api);
    await saveTokens(env.SEED_DEFAULT_PASSWORD ?? 'Demo2026!');
  } catch (e) {
    api.kill();
    app.close();
    throw e;
  }
  return () => {
    api.kill();
    app.close();
    fs.rmSync(TOKENS, { force: true });
  };
}

function readEnv(file: string): Record<string, string> {
  if (!fs.existsSync(file)) return {};
  const lines = fs.readFileSync(file, 'utf8').split('\n').map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/));
  return Object.fromEntries(lines.filter((m) => m != null).map((m) => [m[1], m[2].trim().replace(/^(['"])(.*)\1$/, '$2')]));
}

async function createDatabase(env: NodeJS.ProcessEnv) {
  const mysql = createRequire(path.join(API, 'package.json'))('mysql2/promise');
  const connection = await mysql.createConnection({ host: env.DB_HOST, port: Number(env.DB_PORT ?? 3306), user: env.DB_USER, password: env.DB_PASSWORD });
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4`);
  await connection.end();
}

function serveApp() {
  const server = http.createServer((req, res) => {
    let file = path.normalize(path.join(WEB, decodeURIComponent((req.url ?? '/').split('?')[0])));
    if (!file.startsWith(WEB) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(WEB, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  server.listen(APP_PORT, '127.0.0.1');
  return server;
}

async function waitForApi(api: ChildProcess) {
  for (let i = 0; i < 100; i++) {
    if (api.exitCode != null) throw new Error('A API de testes não arrancou.');
    if (await fetch(`${API_URL}/campaigns/public-map`).then((r) => r.ok, () => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('A API de testes não respondeu.');
}

// Uma sessão por conta: a API só aceita 20 entradas em 15 minutos.
async function saveTokens(password: string) {
  const tokens: Record<string, string> = {};
  for (const account of ACCOUNTS) {
    const res = await fetch(`${API_URL}/sessions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: `${account}@demo.pt`, password }) });
    const body = (await res.json()) as { token?: string; data?: { token?: string } };
    const token = body.token ?? body.data?.token;
    if (!token) throw new Error(`Não foi possível entrar com ${account}@demo.pt (${res.status}).`);
    tokens[account] = token;
  }
  fs.writeFileSync(TOKENS, JSON.stringify(tokens), { mode: 0o600 });
}
