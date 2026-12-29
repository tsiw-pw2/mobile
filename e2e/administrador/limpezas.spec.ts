import { button, expect, field, heading, pickBeach, test, text, unique } from '../organizador/dados';

for (const by of ['organizador', 'organizador2'] as const) {
  test(`gere uma limpeza de ${by}`, async ({ as, api, data }) => {
    const campaign = await data.campaign({ by, people: ['falta'], started: true });
    const title = unique('Mudada pela administração');
    const page = await as('admin', `/campaign/${campaign.id}`);
    await button(page, 'Editar limpeza').click();
    await field(page, 'Nome').fill(title);
    await button(page, 'Guardar').click();
    await expect(heading(page, title)).toBeVisible();
    await button(page, 'Pessoas').click();
    await button(page, 'Marcar').click();
    await expect(text(page, '1 inscrito, 1 presente')).toBeVisible();
    const { body } = await api('admin', 'GET', `/campaigns/${campaign.id}`);
    expect(body.title).toBe(title);
    // Continua a ser de quem a criou.
    expect(body.organizer.id).toBe((await api(by, 'GET', '/users/me')).body.id);
  });
}

test('elimina uma limpeza de outra pessoa, depois de confirmar', async ({ as, api, data }) => {
  const campaign = await data.campaign({ by: 'organizador2' });
  const page = await as('admin', `/campaign/${campaign.id}`);
  await button(page, 'Eliminar limpeza').click();
  await expect(text(page, 'Não se pode desfazer.')).toBeVisible();
  await button(page, 'Eliminar').click();
  await expect(button(page, 'Limpeza eliminada')).toBeVisible();
  await expect(heading(page, 'Praias')).toBeVisible();
  expect((await api('admin', 'GET', `/campaigns/${campaign.id}`)).status).toBe(404);
});

test('cria uma limpeza e aparece como quem organiza', async ({ as, data }) => {
  const campaign = await data.campaign({ by: 'admin' });
  const page = await as('admin', `/campaign/${campaign.id}`);
  await expect(text(page, 'Organizada por ti')).toBeVisible();
  await expect(button(page, 'Inscrever-me')).toBeHidden();
});

test('no mapa, tem o lápis e pode criar praias e limpezas', async ({ as, data }) => {
  const beach = await data.beach();
  const page = await as('admin', '/');
  await expect(button(page, 'Nova praia')).toBeVisible();
  await pickBeach(page, beach.name);
  await expect(button(page, 'Criar limpeza aqui')).toBeVisible();
  await button(page, `Editar ${beach.name}`).click();
  await expect(heading(page, 'Editar praia')).toBeVisible();
});

test('a barra e o perfil de quem administra têm tudo no sítio', async ({ as }) => {
  const page = await as('admin', '/dashboard');
  await expect(page.getByRole('tab')).toHaveCount(5);
  for (const [tab, title] of [['Limpezas', 'Limpezas'], ['Praias', 'Praias'], ['Pessoas', 'Pessoas'], ['Resumo', 'Resumo'], ['Perfil', 'Perfil']]) {
    await page.getByRole('tab', { name: tab }).click();
    await expect(heading(page, title)).toBeVisible();
  }
  await expect(text(page, 'Administrador')).toBeVisible();
  await button(page, 'Números da Mariva').click();
  await expect(text(page, 'Resíduos por tipo')).toBeVisible();
});
