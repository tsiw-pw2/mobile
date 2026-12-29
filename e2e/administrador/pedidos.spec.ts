import type { Page } from '@playwright/test';
import { button, drag, expect, heading, send, test, text, unique, type Data } from '../organizador/dados';

const LIST = /\/organizer-requests\?/;

// Um pedido de uma conta nova; a lista mostra só esse, para não mexer nos dos outros testes.
async function newRequest(data: Data) {
  const person = await data.person();
  const groupName = unique('Grupo');
  const { body } = await send(person.token, 'POST', '/organizer-requests', { groupName, municipality: 'Matosinhos', reason: 'Limpamos a praia todos os meses.' });
  return { person, groupName, id: body.id as string };
}

async function showOnly(page: Page, id: string) {
  await page.route(LIST, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    const mine = body.data.filter((r: { id: string }) => r.id === id);
    await route.fulfill({ response, json: { ...body, data: mine, total: mine.length } });
  });
  await page.goto('/requests');
}

const fake = (n: number) => ({
  id: `f1000000-0005-4000-8000-00000000090${n}`,
  groupName: `Grupo ${n}`,
  municipality: 'Espinho',
  reason: `Motivo ${n}`,
  status: 'pending',
  createdAt: '2026-01-10T10:00:00.000Z',
  user: { id: `f1000000-0001-4000-8000-00000000090${n}`, name: `Pessoa ${n}`, email: `p${n}@demo.pt`, avatarUrl: null, createdAt: '2025-03-01T10:00:00.000Z', campaignsCount: n, beachesCount: 2 },
});

// Pedidos que não existem, para ver o ecrã sem responder a nenhum.
async function showFake(page: Page, count: number) {
  const data = Array.from({ length: count }, (_, i) => fake(i + 1));
  await page.route(LIST, async (route) => route.fulfill({ response: await route.fetch(), json: { data, page: 1, pageSize: 50, total: count } }));
  await page.goto('/requests');
}

async function swipe(page: Page, reason: string, distance: number, before?: () => Promise<void>) {
  const card = text(page, `«${reason}»`);
  // A animação de abertura da app tapa o ecrã no primeiro segundo e ficava com o gesto.
  await card.click({ trial: true });
  const box = (await card.boundingBox())!;
  await drag(page, { x: box.x + 20, y: box.y + box.height / 2 }, { x: distance }, before);
}

test('aprovar um pedido faz da pessoa organizadora, com o nome do grupo já preenchido', async ({ as, api, data }) => {
  const { person, groupName, id } = await newRequest(data);
  const page = await as('admin');
  await showOnly(page, id);
  await expect(text(page, person.name)).toBeVisible();
  await expect(text(page, `${groupName}, Matosinhos`)).toBeVisible();
  await expect(text(page, '«Limpamos a praia todos os meses.»')).toBeVisible();
  await button(page, 'Aprovar').click();
  await expect(text(page, 'Não há pedidos à espera')).toBeVisible();
  const { body } = await api('admin', 'GET', `/users/${person.id}`);
  expect(body.role).toBe('organizer');
  await button(page, 'Voltar ao resumo').click();
  await expect(heading(page, 'Pedidos')).toBeHidden();
});

test('recusar um pedido pede confirmação, e a pessoa vê a resposta', async ({ as, api, data }) => {
  const { person, id } = await newRequest(data);
  const answer = async () => (await send(person.token, 'GET', '/organizer-requests/me')).body.request.status;
  const page = await as('admin');
  await showOnly(page, id);
  await button(page, 'Recusar').click();
  await expect(heading(page, /* primeiro nome */ 'Recusar o pedido de Pessoa?')).toBeVisible();
  await button(page, 'Voltar').last().click();
  await expect(heading(page, 'Recusar o pedido de Pessoa?')).toBeHidden();
  expect(await answer()).toBe('pending');
  await button(page, 'Recusar').click();
  await expect(heading(page, 'Recusar o pedido de Pessoa?')).toBeVisible();
  await button(page, 'Recusar').last().click();
  await expect(text(page, 'Não há pedidos à espera')).toBeVisible();
  expect(await answer()).toBe('refused');
  expect((await api('admin', 'GET', `/users/${person.id}`)).body.role).toBe('volunteer');
});

test('deslizar para a direita aprova', async ({ as, api, data }) => {
  const { person, id } = await newRequest(data);
  const page = await as('admin');
  await showOnly(page, id);
  await expect(text(page, person.name)).toBeVisible();
  await swipe(page, 'Limpamos a praia todos os meses.', 180);
  await expect(text(page, 'Não há pedidos à espera')).toBeVisible();
  expect((await api('admin', 'GET', `/users/${person.id}`)).body.role).toBe('organizer');
});

test('deslizar para a esquerda só recusa depois de confirmar', async ({ as }) => {
  const page = await as('admin');
  await showFake(page, 1);
  await expect(text(page, 'Pessoa 1')).toBeVisible();
  await swipe(page, 'Motivo 1', -180);
  await expect(heading(page, 'Recusar o pedido de Pessoa?')).toBeVisible();
  await button(page, 'Voltar').last().click();
  await expect(text(page, 'Pessoa 1')).toBeInViewport({ ratio: 1 });
});

test('largar a meio faz o cartão voltar ao sítio', async ({ as }) => {
  const page = await as('admin');
  await showFake(page, 1);
  await expect(text(page, 'Pessoa 1')).toBeVisible();
  const left = async () => Math.round((await text(page, 'Pessoa 1').boundingBox())!.x);
  const start = await left();
  await swipe(page, 'Motivo 1', 60, () => expect.poll(left).toBeGreaterThan(start + 30));
  await expect.poll(left).toBe(start);
  await expect(button(page, 'Aprovar')).toBeEnabled();
});

test('com vários pedidos, conta-os e passa ao seguinte', async ({ as }) => {
  const page = await as('admin');
  await showFake(page, 2);
  await page.route(/\/organizer-requests\/f1/, (route) => route.fulfill({ json: {}, headers: { 'Access-Control-Allow-Origin': new URL(page.url()).origin, 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'PATCH' } }));
  await expect(text(page, 'Pedido 1 de 2')).toBeVisible();
  await button(page, 'Aprovar').click();
  await expect(text(page, 'Pessoa 2')).toBeVisible();
  await expect(text(page, 'Pessoa 1')).toBeHidden();
});

test('um pedido a que já responderam noutro sítio avisa e não some sem explicação', async ({ as }) => {
  const page = await as('admin');
  await showFake(page, 1);
  // A API não conhece este pedido: responde com erro.
  await button(page, 'Aprovar').click();
  await expect(text(page, 'Não foi possível')).toBeVisible();
  await button(page, 'Fechar').last().click();
  await expect(text(page, 'Pessoa 1')).toBeVisible();
});

test('sem pedidos, volta ao resumo', async ({ as }) => {
  const page = await as('admin', '/dashboard');
  await showFake(page, 0);
  await expect(text(page, 'Os novos pedidos aparecem no resumo.')).toBeVisible();
});
