import type { Page } from '@playwright/test';
import { button, drag, expect, heading, test, text } from '../organizador/dados';
import { settledY } from '../visitante/helpers';

const ATTENTION = /\/dashboards\/attention$/;

// O resumo depende de tudo o que está na base de dados: cada teste muda só as partes que quer ver.
async function openWith(page: Page, changes: Record<string, unknown>) {
  await page.route(ATTENTION, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), ...changes } });
  });
  await page.goto('/dashboard');
  await expect(heading(page, 'Resumo')).toBeVisible();
}

const drawer = (page: Page) => heading(page, 'Mais informações');
async function openDrawer(page: Page) {
  await button(page, 'Ver os números da Mariva').click();
  await button(page, 'Ver mais informações').click();
  await expect(text(page, 'Resíduos por tipo')).toBeVisible();
}

test('o resumo mostra os pedidos, as limpezas sem resíduos e as lotadas da API', async ({ as, data }) => {
  await data.campaign({ started: true, status: 'concluida' });
  const page = await as('admin');
  const [answer] = await Promise.all([page.waitForResponse(ATTENTION), page.goto('/dashboard')]);
  const { withoutWaste, full } = await answer.json();
  await expect(text(page, withoutWaste.length === 1 ? '1 limpeza sem resíduos' : `${withoutWaste.length} limpezas sem resíduos`)).toBeVisible();
  await expect(text(page, full.length === 1 ? '1 limpeza lotada' : `${full.length} limpezas lotadas`)).toBeVisible();
  await expect(text(page, /^Olá/)).toBeHidden();
});

test('cada cartão do resumo abre o sítio certo', async ({ as, data }) => {
  const empty = await data.campaign({ started: true, status: 'concluida' });
  const full = await data.campaign({ people: ['novo'], vacancies: 1 });
  const summary = ({ id, title }: { id: string; title: string }) => [{ id, title, startDate: '2026-12-20' }];
  const page = await as('admin');
  await openWith(page, { organizerRequests: { total: 2, groupNames: ['Grupo A', 'Grupo B'] }, withoutWaste: summary(empty), full: summary(full) });
  await expect(text(page, 'Grupo A e mais um')).toBeVisible();
  await button(page, 'Ver pedidos').click();
  await expect(heading(page, 'Pedidos')).toBeVisible();
  await page.goto('/dashboard');
  await expect(text(page, '1 limpeza sem resíduos')).toBeVisible();
  await button(page, 'Abrir').first().click();
  await expect(heading(page, empty.title)).toBeVisible();
  await page.goto('/dashboard');
  await button(page, 'Abrir').last().click();
  await expect(heading(page, full.title)).toBeVisible();
  await expect(text(page, 'Lotada')).toBeVisible();
});

test('com tudo tratado, diz que não há nada à espera', async ({ as }) => {
  const page = await as('admin');
  await openWith(page, { organizerRequests: { total: 0, groupNames: [] }, withoutWaste: [], full: [] });
  await expect(text(page, 'Não há nada à tua espera')).toBeVisible();
  await button(page, 'Ver os números da Mariva').click();
  await button(page, 'Voltar ao resumo').click();
  await expect(heading(page, 'Resumo')).toBeVisible();
});

test('os números da Mariva voltam às coisas à espera', async ({ as }) => {
  const page = await as('admin');
  await openWith(page, { organizerRequests: { total: 1, groupNames: ['Grupo A'] }, withoutWaste: [], full: [] });
  await button(page, 'Ver os números da Mariva').click();
  await expect(heading(page, 'Números da Mariva')).toBeVisible();
  for (const label of ['campanhas', 'pessoas', 'praias']) await expect(text(page, label)).toBeVisible();
  await button(page, '1 coisa à tua espera').click();
  await expect(button(page, 'Ver pedidos')).toBeVisible();
});

test('o painel Mais informações fecha no X e ao tocar fora', async ({ as }) => {
  const page = await as('admin', '/dashboard');
  await openDrawer(page);
  await button(page, 'Fechar').last().click();
  await expect(drawer(page)).toBeHidden();
  await button(page, 'Ver mais informações').click();
  await expect(drawer(page)).toBeVisible();
  await page.mouse.click(200, 20);
  await expect(drawer(page)).toBeHidden();
});

test('o painel Mais informações fecha ao arrastar para baixo; um arrasto pequeno volta ao sítio', async ({ as }) => {
  const page = await as('admin', '/dashboard');
  await openDrawer(page);
  // Espera que o painel acabe de subir.
  const top = async () => Math.round((await drawer(page).boundingBox())?.y ?? 0);
  await expect.poll(async () => (await top()) < 120).toBe(true);
  await settledY(drawer(page));
  const start = await top();
  const pull = async (distance: number) => {
    const box = (await drawer(page).boundingBox())!;
    await drag(page, { x: box.x + box.width - 20, y: box.y + box.height / 2 }, { y: distance });
  };
  await pull(30);
  await expect.poll(top).toBe(start);
  await pull(450);
  await expect(drawer(page)).toBeHidden();
});

test('abrir a campanha a partir do painel fecha-o e mostra a limpeza', async ({ as }) => {
  const page = await as('admin', '/dashboard');
  await openDrawer(page);
  await button(page, 'Abrir campanha').click();
  await expect(drawer(page)).toBeHidden();
  await expect(button(page, 'Editar limpeza')).toBeVisible();
});

test('sem ligação, explica e deixa tentar outra vez', async ({ as }) => {
  const page = await as('admin', '/campaigns');
  await page.route(ATTENTION, (route) => route.abort());
  await page.goto('/dashboard');
  await expect(text(page, 'Precisas de internet para aprovar pedidos.')).toBeVisible();
  await page.unroute(ATTENTION);
  await button(page, 'Tentar outra vez').click();
  await expect(button(page, 'Ver os números da Mariva')).toBeVisible();
});

test('eliminar uma limpeza sem resíduos tira-a do resumo', async ({ as, api, data }) => {
  const campaign = await data.campaign({ started: true, status: 'concluida' });
  const page = await as('admin');
  // Só esta conta: as dos outros testes também mudam o número.
  await page.route(ATTENTION, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    await route.fulfill({ response, json: { ...body, organizerRequests: { total: 0, groupNames: [] }, full: [], withoutWaste: body.withoutWaste.filter((c: { id: string }) => c.id === campaign.id) } });
  });
  await page.goto('/dashboard');
  await expect(text(page, '1 limpeza sem resíduos')).toBeVisible();
  await button(page, 'Abrir').click();
  await button(page, 'Eliminar limpeza').click();
  await button(page, 'Eliminar').click();
  await expect(button(page, 'Limpeza eliminada')).toBeVisible();
  await expect(text(page, 'Não há nada à tua espera')).toBeVisible();
  expect((await api('admin', 'GET', `/campaigns/${campaign.id}`)).status).toBe(404);
});
