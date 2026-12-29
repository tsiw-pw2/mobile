import type { Page } from '@playwright/test';
import { button, expect, heading, test, text } from './dados';

const search = (page: Page, value: string) => page.getByPlaceholder('Nome da limpeza').fill(value);
const card = (page: Page, title: string) => button(page, new RegExp(`^${title}, `));

for (const [status, chip] of [
  ['aberta_inscricoes', 'Abertas'],
  ['em_progresso', 'Em progresso'],
  ['encerrada_inscricoes', 'Encerradas'],
  ['planeada', 'Planeadas'],
  ['concluida', 'Concluídas'],
  ['cancelada', 'Canceladas'],
]) {
  test(`o botão ${chip} mostra as limpezas nesse estado`, async ({ as, data }) => {
    const campaign = await data.campaign({ status });
    const page = await as('organizador', '/campaigns');
    await search(page, campaign.title);
    if (chip === 'Abertas') {
      await button(page, 'Canceladas').click();
      await expect(text(page, 'Nada com esses filtros')).toBeVisible();
    }
    await button(page, chip).click();
    await expect(card(page, campaign.title)).toBeVisible();
    await button(page, 'Todas').click();
    await expect(card(page, campaign.title)).toBeVisible();
  });
}

test('uma limpeza planeada não vai para o mapa, mas aceita inscrições', async ({ api, data }) => {
  const campaign = await data.campaign({ status: 'planeada' });
  const map = await api(null, 'GET', '/campaigns/public-map');
  expect(map.body.items.some((pin: { campaignId: string }) => pin.campaignId === campaign.id)).toBe(false);
  expect((await api('novo', 'POST', `/campaigns/${campaign.id}/registrations`)).status).toBe(201);
});

test('só as minhas esconde as limpezas de outro grupo', async ({ as, data }) => {
  const title = `Mista ${Date.now()}`;
  await data.campaign({ title: `${title} minha` });
  await data.campaign({ title: `${title} deles`, by: 'organizador2' });
  const page = await as('organizador', '/campaigns');
  await search(page, title);
  await expect(card(page, `${title} deles`)).toBeVisible();
  await button(page, 'Filtros').click();
  await page.getByRole('switch', { name: 'Só as minhas' }).click();
  await button(page, 'Ver 1 limpeza').click();
  await expect(heading(page, 'Filtros')).toBeHidden();
  await expect(card(page, `${title} minha`)).toBeVisible();
  await expect(card(page, `${title} deles`)).toBeHidden();
  await button(page, 'Filtros: só as minhas').click();
  await button(page, 'Limpar filtros').last().click();
  await button(page, 'Ver 2 limpezas').click();
  await expect(card(page, `${title} deles`)).toBeVisible();
});

test('filtra por praia e por data, e limpa os filtros a partir da lista vazia', async ({ as, data }) => {
  const campaign = await data.campaign({ start: 40 });
  const page = await as('organizador', '/campaigns');
  await button(page, 'Filtros').click();
  await button(page, 'Distrito').click();
  await page.getByRole('radio', { name: 'Porto', exact: true }).click();
  await button(page, 'Praia').click();
  await page.getByRole('radio', { name: `${campaign.beach.name}, Matosinhos` }).click();
  await button(page, 'Ver 1 limpeza').click();
  await expect(card(page, campaign.title)).toBeVisible();
  await button(page, /^Filtros: Porto, /).click();
  await button(page, 'Data').click();
  await page.getByRole('radio', { name: 'Próximos 7 dias' }).click();
  await button(page, 'Nenhuma limpeza').click();
  await expect(heading(page, 'Filtros')).toBeHidden();
  await expect(text(page, 'Nada com esses filtros')).toBeVisible();
  await button(page, 'Limpar filtros').click();
  await expect(button(page, 'Filtros')).toBeVisible();
});
