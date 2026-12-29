import { button, expect, field, heading, test, text } from './dados';

test('o perfil de quem organiza tem os atalhos de gestão', async ({ as }) => {
  const page = await as('organizador', '/profile');
  await expect(text(page, 'Organizador')).toBeVisible();
  for (const name of ['Editar perfil', 'Alterar palavra-passe', 'Avisos', 'Grupo ou entidade', 'Os meus bilhetes', 'O meu impacto', 'Números da Mariva', 'Pesos por enviar']) await expect(button(page, name)).toBeVisible();
  await expect(button(page, 'Quero organizar limpezas')).toBeHidden();
  for (const [row, title] of [['O meu impacto', 'O teu impacto'], ['Números da Mariva', 'Números da Mariva'], ['Pesos por enviar', 'Pesos por enviar'], ['Grupo ou entidade', 'Grupo ou entidade']]) {
    await button(page, row).click();
    await expect(heading(page, title)).toBeVisible();
    await button(page, 'Voltar').click();
    await expect(heading(page, 'Perfil')).toBeVisible();
  }
});

test('a barra de quem organiza tem Limpezas, Praias e Perfil', async ({ as }) => {
  const page = await as('organizador', '/campaigns');
  await expect(page.getByRole('tab')).toHaveCount(3);
  for (const [tab, title] of [['Praias', 'Praias'], ['Perfil', 'Perfil'], ['Limpezas', 'Limpezas']]) {
    await page.getByRole('tab', { name: tab }).click();
    await expect(heading(page, title)).toBeVisible();
  }
});

test('o nome do grupo aparece nas limpezas, em vez do nome da pessoa, e o email é público', async ({ as, api, data }) => {
  const campaign = await data.campaign({ by: 'organizador2' });
  const page = await as('organizador2', '/profile/entity');
  await field(page, 'Nome').fill('Grupo Onda Nova');
  await field(page, 'Concelho').fill('Matosinhos');
  await field(page, 'Email de contacto').fill('grupo');
  await button(page, 'Guardar').click();
  await expect(text(page, 'Email inválido.')).toBeVisible();
  await field(page, 'Email de contacto').fill('grupo@demo.pt');
  await button(page, 'Guardar').click();
  await expect(button(page, 'Guardado')).toBeVisible();
  const seen = async () => (await api('voluntario', 'GET', `/campaigns/${campaign.id}`)).body.organizer;
  expect(await seen()).toMatchObject({ entityName: 'Grupo Onda Nova', entityEmail: 'grupo@demo.pt' });

  // Vazio volta a mostrar o nome da pessoa.
  await page.goto('/profile/entity');
  await expect(field(page, 'Nome')).toHaveValue('Grupo Onda Nova');
  for (const label of ['Nome', 'Concelho', 'Email de contacto']) await field(page, label).fill('');
  await button(page, 'Guardar').click();
  await expect(button(page, 'Guardado')).toBeVisible();
  expect((await seen()).entityName).toBeNull();
});

test('o impacto sem participações convida a procurar limpezas', async ({ as }) => {
  const page = await as('organizador2', '/profile/impact');
  await expect(text(page, 'O teu toldo cresce depois da primeira limpeza com presença confirmada.')).toBeVisible();
  await button(page, 'Procurar limpezas').click();
  await expect(heading(page, 'Praias')).toBeVisible();
});

test('os números da Mariva mostram os totais da API e abrem a próxima campanha', async ({ as }) => {
  const page = await as('organizador');
  const [answer] = await Promise.all([page.waitForResponse(/\/dashboards\/overview$/), page.goto('/numbers')]);
  const { metrics } = await answer.json();
  await expect(text(page, 'campanhas').locator('..')).toContainText(metrics.campaignCount.toLocaleString('pt-PT'));
  await expect(text(page, 'praias').locator('..')).toContainText(metrics.beachCount.toLocaleString('pt-PT'));
  for (const title of ['Próxima campanha', 'Limpezas', 'Quilos por mês', 'Praias com mais recolhas', 'Resíduos por tipo']) await expect(text(page, title).first()).toBeVisible();
  await button(page, 'Abrir campanha').click();
  await expect(button(page, 'Como chegar')).toBeVisible();
});

test('os números sem ligação deixam tentar outra vez', async ({ as }) => {
  const page = await as('organizador');
  await page.route(/\/dashboards\/overview$/, (route) => route.abort());
  await page.goto('/numbers');
  await expect(button(page, /^Tentar/)).toBeVisible();
  await page.unroute(/\/dashboards\/overview$/);
  await button(page, /^Tentar/).click();
  await expect(text(page, 'Resíduos por tipo')).toBeVisible();
});
