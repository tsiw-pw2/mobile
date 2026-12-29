import { button, choose, expect, field, heading, pickBeach, test, text, unique } from './dados';

type Api = (account: 'organizador', method: string, path: string) => Promise<{ status: number; body: any }>;
const find = async (api: Api, name: string) => (await api('organizador', 'GET', `/beaches?q=${encodeURIComponent(name)}`)).body.data;

test('cria uma praia, escolhendo o distrito e só depois o concelho', async ({ as, api }) => {
  const name = unique('Praia nova');
  const page = await as('organizador');
  await button(page, 'Nova praia').click();
  await field(page, 'Nome').fill(name);
  await expect(button(page, 'Concelho: por escolher')).toBeDisabled();
  await expect(text(page, 'Escolhe primeiro o distrito')).toBeVisible();
  await choose(page, 'Distrito', 'Faro');
  await expect(button(page, 'Concelho: por escolher')).toBeEnabled();
  await button(page, 'Concelho: por escolher').click();
  // Só os concelhos desse distrito.
  await expect(page.getByRole('radio', { name: 'Albufeira' })).toBeAttached();
  await expect(page.getByRole('radio', { name: 'Matosinhos' })).toHaveCount(0);
  await page.getByRole('radio', { name: 'Lagos', exact: true }).click();
  await field(page, 'Latitude').fill('37,1');
  await field(page, 'Longitude').fill('-8.67');
  await button(page, 'Criar praia').click();
  await expect(button(page, 'Praia criada')).toBeVisible();
  await expect(button(page, name)).toBeVisible();
  const [beach] = await find(api, name);
  expect(beach).toMatchObject({ name, district: 'faro', municipality: 'Lagos' });
  expect([Number(beach.latitude), Number(beach.longitude)]).toEqual([37.1, -8.67]);
});

test('sem os campos preenchidos, diz o que falta em cada um', async ({ as }) => {
  const page = await as('organizador', '/beach/new');
  await button(page, 'Criar praia').click();
  for (const message of ['Indica o nome da praia.', 'Escolhe o distrito.', 'Escolhe o concelho.', 'Indica a latitude.', 'Indica a longitude.']) await expect(text(page, message)).toBeVisible();
});

test('coordenadas fora dos limites não se aceitam', async ({ as }) => {
  const page = await as('organizador', '/beach/new');
  await field(page, 'Latitude').fill('91');
  await field(page, 'Longitude').fill('abc');
  await button(page, 'Criar praia').click();
  await expect(text(page, 'Latitude inválida.')).toBeVisible();
  await expect(text(page, 'Longitude inválida.')).toBeVisible();
});

test('mudar de distrito limpa o concelho; voltar a escolher o mesmo mantém-no', async ({ as }) => {
  const page = await as('organizador', '/beach/new');
  await choose(page, 'Distrito', 'Porto');
  await choose(page, 'Concelho', 'Matosinhos');
  await choose(page, 'Distrito', 'Porto');
  await expect(button(page, 'Concelho: Matosinhos')).toBeVisible();
  await choose(page, 'Distrito', 'Faro');
  await expect(button(page, 'Concelho: por escolher')).toBeEnabled();
});

test('a lista de distritos fecha sem escolher nada', async ({ as }) => {
  const page = await as('organizador', '/beach/new');
  await button(page, 'Distrito: por escolher').click();
  await expect(page.getByRole('radio', { name: 'Aveiro' })).toBeVisible();
  await button(page, 'Fechar').last().click();
  await expect(page.getByRole('radio', { name: 'Aveiro' })).toBeHidden();
  await expect(button(page, 'Distrito: por escolher')).toBeVisible();
});

test('edita uma praia a partir do mapa', async ({ as, api, data }) => {
  const beach = await data.beach();
  const name = unique('Praia com outro nome');
  const page = await as('organizador');
  await pickBeach(page, beach.name);
  await button(page, `Editar ${beach.name}`).click();
  await expect(button(page, 'Distrito: Porto')).toBeVisible();
  await expect(button(page, 'Concelho: Matosinhos')).toBeVisible();
  await field(page, 'Nome').fill(name);
  await choose(page, 'Concelho', 'Vila do Conde');
  await button(page, 'Guardar').click();
  await expect(button(page, 'Guardado')).toBeVisible();
  await expect(button(page, `Editar ${name}`)).toBeVisible();
  expect((await api('organizador', 'GET', `/beaches/${beach.id}`)).body).toMatchObject({ name, municipality: 'Vila do Conde', district: 'porto' });
});

test('elimina uma praia sem limpezas e ela sai do mapa', async ({ as, api, data }) => {
  const beach = await data.beach();
  const page = await as('organizador');
  await pickBeach(page, beach.name);
  await button(page, `Editar ${beach.name}`).click();
  await button(page, 'Eliminar praia').click();
  await expect(heading(page, 'Eliminar a praia?')).toBeVisible();
  await button(page, 'Voltar').last().click();
  await expect(heading(page, 'Eliminar a praia?')).toBeHidden();
  await button(page, 'Eliminar praia').click();
  await button(page, 'Eliminar').click();
  await expect(button(page, 'Praia eliminada')).toBeVisible();
  await expect(heading(page, 'Praias')).toBeVisible();
  await expect(button(page, beach.name)).toBeHidden();
  expect((await api('organizador', 'GET', `/beaches/${beach.id}`)).status).toBe(404);
});

test('uma praia com limpezas não se deixa eliminar e a app explica porquê', async ({ as, api, data }) => {
  const { beach } = await data.campaign();
  const page = await as('organizador', `/beach/${beach.id}`);
  await button(page, 'Eliminar praia').click();
  await button(page, 'Eliminar').click();
  await expect(text(page, 'Esta praia está a ser usada em campanhas e não pode ser eliminada.')).toBeVisible();
  await button(page, 'Fechar').last().click();
  await expect(heading(page, 'Editar praia')).toBeVisible();
  expect((await api('organizador', 'GET', `/beaches/${beach.id}`)).status).toBe(200);
});

test('uma praia que já não existe mostra um erro', async ({ as, api, data }) => {
  const beach = await data.beach();
  await api('organizador', 'DELETE', `/beaches/${beach.id}`);
  const page = await as('organizador', `/beach/${beach.id}`);
  await expect(text(page, 'Já não encontrámos o que procuras. Pode ter sido eliminado.')).toBeVisible();
});
