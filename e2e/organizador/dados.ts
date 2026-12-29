import { addDays, format } from 'date-fns';
import type { Page } from '@playwright/test';
import { API_URL, type Account } from '../env';
import { expect as baseExpect, test as base } from '../fixtures';

// Com o computador ocupado, um ecrã pode demorar mais do que os 7 segundos da configuração.
export const expect = baseExpect.configure({ timeout: 15_000 });

// Os dados de cada teste são só dele: praia, limpeza e pessoas novas, criadas pela API.

type Result = { status: number; body: any };
type Send = (account: Account | null, method: string, path: string, body?: unknown) => Promise<Result>;

export type Beach = { id: string; name: string };
export type Campaign = { id: string; title: string; beach: Beach; people: Record<string, string> };
export type Person = { id: string; name: string; email: string; password: string; token: string };

type CampaignOptions = {
  by?: Account;
  title?: string;
  status?: string;
  // Começou ontem e acaba para a semana: já se pode pesar e ainda não terminou.
  started?: boolean;
  // Dias a contar de hoje.
  start?: number;
  vacancies?: number | null;
  information?: string;
  // Contas a inscrever.
  people?: Account[];
  beaches?: Beach[];
};

export type Data = {
  beach: (values?: Partial<{ name: string; district: string; municipality: string }>) => Promise<Beach>;
  campaign: (options?: CampaignOptions) => Promise<Campaign>;
  // Regista um peso, por omissão de garrafas PET (Plástico).
  weigh: (campaign: Campaign, kg: number, wasteId?: string) => Promise<string>;
  // Conta nova: a API só aceita 10 por corrida.
  person: (name?: string) => Promise<Person>;
};

export const day = (days: number) => format(addDays(new Date(), days), 'yyyy-MM-dd');
export const PET = '50000000-0000-4000-8000-000000000001';
export const testId = (kind: number, n: number) => `f1000000-000${kind}-4000-8000-${String(n).padStart(12, '0')}`;

let count = 0;
// Nome que não se repete, nem entre testes nem entre processos.
export const unique = (text: string) => `${text} ${process.pid.toString(36)}${(++count).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

function ok({ status, body }: Result, what: string) {
  if (status >= 300) throw new Error(`${what}: ${status} ${JSON.stringify(body)}`);
  return body;
}

function build(api: Send): Data {
  const beach: Data['beach'] = async (values = {}) => {
    const name = values.name ?? unique('Praia de teste');
    const body = ok(await api('organizador', 'POST', '/beaches', { name, district: values.district ?? 'porto', municipality: values.municipality ?? 'Matosinhos', latitude: 41.2, longitude: -8.7 }), 'Criar praia');
    return { id: body.id, name };
  };
  return {
    beach,
    campaign: async ({ by = 'organizador', title = unique('Limpeza de teste'), status = 'aberta_inscricoes', started, start = 10, vacancies = 40, information = '', people = [], beaches } = {}) => {
      const own = beaches ?? [await beach()];
      const values = { title, information, vacancies, meetingLocation: 'Junto ao farol', meetingTime: '09:00', endTime: '12:00', whatToBring: ['Luvas'] };
      const open = { ...values, status: people.length > 0 ? 'aberta_inscricoes' : status, startDate: day(start), endDate: day(start) };
      const { id } = ok(await api(by, 'POST', '/campaigns', { ...open, district: 'porto', beachIds: own.map((b) => b.id) }), 'Criar limpeza');
      const registrations: Record<string, string> = {};
      // Só se aceitam inscrições antes de a limpeza começar.
      for (const account of people) registrations[account] = ok(await api(account, 'POST', `/campaigns/${id}/registrations`), 'Inscrever').id;
      if (started) ok(await api(by, 'PATCH', `/campaigns/${id}`, { ...values, status: status === 'aberta_inscricoes' ? 'em_progresso' : status, startDate: day(-1), endDate: day(7) }), 'Começar limpeza');
      else if (open.status !== status) ok(await api(by, 'PATCH', `/campaigns/${id}`, { ...open, status }), 'Mudar estado');
      return { id, title, beach: own[0], people: registrations };
    },
    weigh: async (campaign, kg, wasteId = PET) => ok(await api('admin', 'POST', `/campaigns/${campaign.id}/waste-collections`, { beachId: campaign.beach.id, wasteId, unitQuantity: 1, actualWeightKg: kg }), 'Registar peso').id,
    person: async (name = unique('Pessoa')) => {
      const person = { name, email: `${unique('conta').replace(' ', '')}@demo.pt`, password: 'Teste2026!' };
      const body = ok(await send(null, 'POST', '/users', { ...person, birthDate: '1990-05-10' }), 'Criar conta');
      return { ...person, id: body.id, token: body.session.token };
    },
  };
}

// Pedido com a sessão de uma conta criada no próprio teste.
export async function send(token: string | null, method: string, path: string, body?: unknown): Promise<Result> {
  const res = await fetch(API_URL + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

export const test = base.extend<{ data: Data; patience: void }>({
  // Percorrer vários ecrãs com o computador ocupado passa dos 30 segundos.
  patience: [
    // O Playwright exige aqui um objeto, mesmo vazio.
    // eslint-disable-next-line no-empty-pattern
    async ({}, provide, testInfo) => {
      testInfo.setTimeout(120_000);
      await provide();
    },
    { auto: true },
  ],
  data: async ({ api }, provide) => {
    await provide(build(api));
  },
});

// --- Atalhos para o ecrã ---

export const button = (page: Page, name: string | RegExp) => page.getByRole('button', typeof name === 'string' ? { name, exact: true } : { name });
export const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
export const field = (page: Page, label: string) => page.getByRole('textbox', { name: label, exact: true });
export const text = (page: Page, value: string | RegExp) => page.getByText(value, { exact: true });

// No browser o mapa é uma lista de botões, que os cartões de baixo podem tapar: escolhe-se a praia pela pesquisa.
export async function pickBeach(page: Page, name: string) {
  await page.getByPlaceholder('Praia ou concelho').click();
  await expect(heading(page, 'Procurar praia')).toBeVisible();
  await page.getByPlaceholder('Praia ou concelho').fill(name);
  await button(page, name).click();
}

// Escolhe uma opção num campo que abre uma lista.
export async function choose(page: Page, label: string, option: string) {
  await button(page, new RegExp(`^${label}:`)).click();
  // Só no painel aberto: no browser, a lista anterior ainda está a desaparecer por um instante.
  await page.getByRole('dialog').getByRole('radio', { name: option, exact: true }).click();
  await expect(button(page, `${label}: ${option}`)).toBeVisible();
}

// Arrasta com o dedo. Com o rato, o browser seleciona texto e o gesto perde-se.
// `before` corre com o dedo ainda no ecrã.
export async function drag(page: Page, from: { x: number; y: number }, move: { x?: number; y?: number }, before?: () => Promise<void>) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', part = 0) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: from.x + (move.x ?? 0) * part, y: from.y + (move.y ?? 0) * part }] });
  await touch('touchStart');
  for (let i = 1; i <= 20; i++) await touch('touchMove', i / 20);
  await before?.();
  await touch('touchEnd');
  await cdp.detach();
}

// Os pedidos de pesos falham como sem rede; o resto continua a funcionar.
export const WEIGHTS = (url: URL) => url.pathname.endsWith('/waste-collections');
export const cutWeights = (page: Page) => page.route(WEIGHTS, (route) => (route.request().method() === 'POST' ? route.abort('internetdisconnected') : route.continue()));
