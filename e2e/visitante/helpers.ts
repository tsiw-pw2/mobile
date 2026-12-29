import { type Page, type Route } from '@playwright/test';
import { API_URL } from '../env';
import { expect } from '../fixtures';

// --- Dados de teste (api/scripts/seed/test-data.mjs) ---

const testId = (kind: number, n: number) => `f1000000-000${kind}-4000-8000-${String(n).padStart(12, '0')}`;
const CAMPAIGN_IDS = { azurara: 1, homemDoLeme: 2, dezembro: 3, memoria: 4, leca: 5, carneiro: 7, gaia: 8, janeiro: 10, espinho: 15, angeiras: 17 } as const;
export const campaignId = (name: keyof typeof CAMPAIGN_IDS) => testId(4, CAMPAIGN_IDS[name]);
export const beachId = (n: number) => testId(2, n);

// --- Procurar no ecrã ---

// As páginas anteriores continuam montadas por baixo: interessa a que está à vista, que é a última.
export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true }).filter({ visible: true }).last();
export const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { name, exact: true }).filter({ visible: true }).last();
export const text = (page: Page, value: string | RegExp) => page.getByText(value, { exact: true }).filter({ visible: true }).last();
export const field = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true }).last();

// O arranque da marca fica por cima cerca de dois segundos e apanha os toques dados por coordenadas.
export const splashGone = (page: Page) => expect(page.getByText('Mariva', { exact: true })).toHaveCount(0);

// --- Mapa ---

// Escolhe uma praia pela pesquisa.
export async function chooseBeach(page: Page, name: string) {
  await field(page, 'Praia ou concelho').click();
  await expect(heading(page, 'Procurar praia')).toBeVisible();
  await field(page, 'Praia ou concelho').fill(name);
  await button(page, name).click();
}

// Abre a folha de uma limpeza a partir do mapa.
export async function openSheet(page: Page, beach: string, title: string) {
  await chooseBeach(page, beach);
  await button(page, `${title}. Ver a limpeza`).click();
  await expect(button(page, 'Ver mais')).toBeVisible();
}

// --- Gestos ---

// Arrasta na vertical a partir de um ponto. `midway` corre a meio, com o dedo ainda no ecrã.
export async function drag(page: Page, y: number, distance: number, midway?: () => Promise<unknown>) {
  // No browser, arrastar selecionava texto e cancelava o gesto; no telemóvel isso não acontece.
  await page.addStyleTag({ content: '*{user-select:none!important}' });
  const x = 150;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + distance / 2, { steps: 8 });
  await midway?.();
  await page.mouse.move(x, y + distance, { steps: 8 });
  // Parado antes de largar: conta a distância, e não a velocidade.
  await page.mouse.move(x, y + distance, { steps: 4 });
  await page.mouse.up();
}

// Espera que o elemento pare de se mexer e devolve o meio dele, na vertical.
export async function settledY(locator: ReturnType<typeof text>): Promise<number> {
  let last = -1;
  await expect
    .poll(async () => {
      const box = await locator.boundingBox();
      const y = box ? Math.round(box.y + box.height / 2) : -1;
      const still = y === last && y >= 0;
      last = y;
      return still;
    }, { intervals: [120] })
    .toBe(true);
  return last;
}

// --- Rede ---

const CORS = { 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const matches = (route: Route, path: RegExp, method?: string) => {
  const url = new URL(route.request().url());
  return path.test(url.pathname + url.search) && route.request().method() !== 'OPTIONS' && (!method || route.request().method() === method);
};

// Responde no lugar da API, só para estados que não se conseguem provocar de outra forma.
export async function mock(page: Page, path: RegExp, status: number, body: unknown = null, method?: string) {
  await page.route(`${API_URL}/**`, (route) =>
    matches(route, path, method)
      ? route.fulfill({ status, headers: { ...CORS, 'access-control-allow-origin': new URL(page.url()).origin }, contentType: 'application/json', body: body == null ? '' : JSON.stringify(body) })
      : route.fallback(),
  );
}

// Altera a resposta verdadeira da API.
export async function edit(page: Page, path: RegExp, change: (body: any) => void) {
  await page.route(`${API_URL}/**`, async (route) => {
    if (!matches(route, path, 'GET')) return route.fallback();
    const response = await route.fetch();
    const body = await response.json();
    change(body);
    await route.fulfill({ response, json: body });
  });
}

// A API deixa de responder. Devolve a função que a volta a ligar.
export async function cutApi(page: Page, path = /./): Promise<() => Promise<void>> {
  const handler = (route: Route) => (matches(route, path) ? route.abort() : route.fallback());
  await page.route(`${API_URL}/**`, handler);
  return () => page.unroute(`${API_URL}/**`, handler);
}

// Prende os pedidos até se chamar a função devolvida.
export async function holdApi(page: Page, path: RegExp): Promise<() => void> {
  let release = () => {};
  const free = new Promise<void>((resolve) => (release = resolve));
  await page.route(`${API_URL}/**`, async (route) => {
    if (matches(route, path)) await free;
    await route.fallback();
  });
  return release;
}
