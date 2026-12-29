import type { Page } from '@playwright/test';
import { button, cutWeights, expect, heading, test, text, WEIGHTS, type Campaign } from './dados';

const weight = (page: Page) => page.getByRole('textbox', { name: /^Peso de / });
const tile = (page: Page, name: string, kg?: string) => button(page, `${name}, ${kg ?? 'por pesar'}`);

type Api = (account: 'organizador', method: string, path: string) => Promise<{ body: any }>;
const kgOf = async (api: Api, campaign: Campaign) => Number((await api('organizador', 'GET', `/campaigns/${campaign.id}`)).body.metrics.totalImpactWeightKg);

test('pesa por categoria e passa para o tipo seguinte ainda por pesar', async ({ as, api, data }) => {
  const campaign = await data.campaign({ started: true });
  const page = await as('organizador', `/campaign/${campaign.id}/collect`);
  for (const name of ['Plástico', 'Vidro', 'Metal', 'Beatas', 'Papel', 'Redes de pesca', 'Outros']) await expect(tile(page, name)).toBeVisible();
  await tile(page, 'Plástico').click();
  await expect(text(page, 'Quanto pesou?')).toBeVisible();
  await weight(page).fill('2,5');
  await page.getByRole('textbox', { name: 'Quantidade' }).fill('80');
  await button(page, 'Guardar e pesar outro').click();
  await expect(button(page, 'Peso guardado')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Peso de vidro, em quilos' })).toHaveValue('');
  await expect(text(page, 'Já registaste 2,5 kg de outros tipos.')).toBeVisible();
  await expect(button(page, 'Guardar e pesar outro')).toBeEnabled();
  await weight(page).fill('1.5');
  await button(page, 'Terminar').click();
  await expect(tile(page, 'Plástico', '2,5 kg')).toBeVisible();
  await expect(tile(page, 'Vidro', '1,5 kg')).toBeVisible();
  await expect(text(page, '4 kg')).toBeVisible();
  expect(await kgOf(api, campaign)).toBe(4);
  const { body } = await api('organizador', 'GET', `/campaigns/${campaign.id}/waste-collections`);
  expect(body.data.map((c: { unitQuantity: number }) => c.unitQuantity).sort()).toEqual([1, 80]);
});

test('escolhe o resíduo ao certo e a praia, quando há mais do que um', async ({ as, api, data }) => {
  const beaches = [await data.beach(), await data.beach()];
  const campaign = await data.campaign({ started: true, beaches });
  const page = await as('organizador', `/campaign/${campaign.id}/collect`);
  await tile(page, 'Plástico').click();
  await button(page, 'Microplásticos').click();
  await button(page, beaches[1].name).click();
  await weight(page).fill('0,2');
  await button(page, 'Terminar').click();
  await expect(tile(page, 'Plástico', '0,2 kg')).toBeVisible();
  const [saved] = (await api('organizador', 'GET', `/campaigns/${campaign.id}/waste-collections`)).body.data;
  expect(saved.beach.id).toBe(beaches[1].id);
  expect(saved.waste.name).toMatch(/micropl/i);
});

for (const [value, message] of [
  ['', 'Escreve o peso em quilos.'],
  ['0', 'O peso tem de ser maior do que zero.'],
  ['dois', 'Este peso não é válido.'],
  ['100000', 'O peso é demasiado alto.'],
]) {
  test(`o peso "${value}" não se guarda`, async ({ as, api, data }) => {
    const campaign = await data.campaign({ started: true });
    const page = await as('organizador', `/campaign/${campaign.id}/collect`);
    await tile(page, 'Vidro').click();
    await weight(page).fill(value);
    await button(page, 'Guardar e pesar outro').click();
    await expect(text(page, message)).toBeVisible();
    expect(await kgOf(api, campaign)).toBe(0);
  });
}

test('sem nada escrito, terminar volta à lista de tipos', async ({ as, data }) => {
  const campaign = await data.campaign({ started: true });
  const page = await as('organizador', `/campaign/${campaign.id}/collect`);
  await tile(page, 'Metal').click();
  await button(page, 'Terminar').click();
  await expect(text(page, 'O que recolheram?')).toBeVisible();
  await tile(page, 'Metal').click();
  await button(page, 'Fechar').click();
  await expect(text(page, 'O que recolheram?')).toBeVisible();
});

test('elimina um peso e o total desce', async ({ as, api, data }) => {
  const campaign = await data.campaign({ started: true });
  await data.weigh(campaign, 7);
  const page = await as('organizador', `/campaign/${campaign.id}/collect`);
  await button(page, 'Ver cada registo').click();
  await button(page, 'Eliminar peso').click();
  await expect(heading(page, 'Eliminar este peso?')).toBeVisible();
  await button(page, 'Eliminar').click();
  await expect(button(page, 'Peso eliminado')).toBeVisible();
  await expect(text(page, 'Ainda não há pesos registados.')).toBeVisible();
  expect(await kgOf(api, campaign)).toBe(0);
});

test('sem ligação, o peso fica no telemóvel e reenvia-se à mão sem contar duas vezes', async ({ as, api, data }) => {
  const campaign = await data.campaign({ started: true });
  const page = await as('organizador', `/campaign/${campaign.id}/collect`);
  await cutWeights(page);
  await tile(page, 'Plástico').click();
  await weight(page).fill('4,5');
  await button(page, 'Terminar').click();
  await expect(button(page, 'Guardado no telemóvel')).toBeVisible();
  await expect(text(page, '1 peso por enviar')).toBeVisible();
  // O peso à espera já conta no ecrã.
  await expect(tile(page, 'Plástico', '4,5 kg')).toBeVisible();
  expect(await kgOf(api, campaign)).toBe(0);

  await page.goto(`/campaign/${campaign.id}/day`);
  await expect(button(page, 'Registar resíduos. 4,5 kg até agora')).toBeVisible();
  await text(page, '1 peso por enviar').click();
  await expect(heading(page, 'Pesos por enviar')).toBeVisible();
  await expect(text(page, campaign.title)).toBeVisible();
  await button(page, 'Enviar agora').click();
  await expect(text(page, 'Sem ligação')).toBeVisible();
  await button(page, 'Fechar').last().click();
  await expect(text(page, 'Sem ligação')).toBeHidden();

  await page.unroute(WEIGHTS);
  await button(page, 'Enviar agora').click();
  await expect(text(page, 'Tudo enviado')).toBeVisible();
  await expect(text(page, 'Nada por enviar')).toBeVisible();
  expect(await kgOf(api, campaign)).toBe(4.5);
});

test('se a resposta se perder, repetir o envio não duplica os quilos', async ({ as, api, data }) => {
  const campaign = await data.campaign({ started: true });
  const page = await as('organizador', `/campaign/${campaign.id}/collect`);
  // O pedido chega à API, mas a resposta não volta.
  await page.route(WEIGHTS, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fetch();
    return route.abort();
  });
  await tile(page, 'Plástico').click();
  await weight(page).fill('6');
  await button(page, 'Terminar').click();
  await expect(text(page, '1 peso por enviar')).toBeVisible();
  expect(await kgOf(api, campaign)).toBe(6);
  await page.unroute(WEIGHTS);
  await page.goto('/profile/pending');
  await expect(text(page, 'Nada por enviar')).toBeVisible();
  expect(await kgOf(api, campaign)).toBe(6);
});

test('quando a rede volta, os pesos seguem sozinhos', async ({ as, api, data }) => {
  const campaign = await data.campaign({ started: true });
  const page = await as('organizador', `/campaign/${campaign.id}/collect`);
  await tile(page, 'Vidro').click();
  await page.context().setOffline(true);
  await weight(page).fill('3');
  await button(page, 'Terminar').click();
  await expect(text(page, '1 peso por enviar')).toBeVisible();
  await page.context().setOffline(false);
  await expect(text(page, '1 peso por enviar')).toBeHidden();
  await expect(tile(page, 'Vidro', '3 kg')).toBeVisible();
  expect(await kgOf(api, campaign)).toBe(3);
});

test('um peso recusado mostra o motivo e pode apagar-se', async ({ as, api, data }) => {
  const campaign = await data.campaign({ started: true });
  const page = await as('organizador', `/campaign/${campaign.id}/collect`);
  await cutWeights(page);
  await tile(page, 'Plástico').click();
  await weight(page).fill('8');
  await button(page, 'Terminar').click();
  await expect(text(page, '1 peso por enviar')).toBeVisible();
  // Entretanto, a limpeza foi eliminada noutro telemóvel.
  await api('organizador', 'DELETE', `/campaigns/${campaign.id}`);
  await page.unroute(WEIGHTS);
  await page.goto('/profile/pending');
  await expect(text(page, /^Não foi aceite: /)).toBeVisible();
  await button(page, 'Enviar agora').click();
  await expect(text(page, 'Não foram aceites')).toBeVisible();
  await button(page, 'Fechar').last().click();
  await button(page, 'Apagar peso por enviar').click();
  await expect(heading(page, 'Apagar este peso?')).toBeVisible();
  await button(page, 'Apagar').click();
  await expect(button(page, 'Peso apagado')).toBeVisible();
  await expect(text(page, 'Nada por enviar')).toBeVisible();
});

test('terminar com pesos por enviar conta-os e não avisa que faltam resíduos', async ({ as, data }) => {
  const campaign = await data.campaign({ started: true });
  const page = await as('organizador', `/campaign/${campaign.id}/collect`);
  await cutWeights(page);
  await tile(page, 'Plástico').click();
  await weight(page).fill('5');
  await button(page, 'Terminar').click();
  await expect(tile(page, 'Plástico', '5 kg')).toBeVisible();
  await button(page, 'Terminar').click();
  await expect(heading(page, 'Terminar a limpeza?')).toBeVisible();
});

test('terminar a sessão com pesos por enviar avisa que ficam no telemóvel', async ({ as, data }) => {
  const campaign = await data.campaign({ started: true });
  const page = await as('organizador', `/campaign/${campaign.id}/collect`);
  await cutWeights(page);
  await tile(page, 'Plástico').click();
  await weight(page).fill('5');
  await button(page, 'Terminar').click();
  await expect(text(page, '1 peso por enviar')).toBeVisible();
  await page.goto('/profile');
  await expect(text(page, '1 neste telemóvel')).toBeVisible();
  await button(page, 'Terminar sessão').click();
  await expect(text(page, 'Tens pesos por enviar. Ficam neste telemóvel e só seguem quando voltares a entrar com esta conta.')).toBeVisible();
  await button(page, 'Ficar').click();
  await expect(heading(page, 'Perfil')).toBeVisible();
});
