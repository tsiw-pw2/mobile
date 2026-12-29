import { button, expect, heading, pickBeach, test, testId, text, unique, PET } from '../organizador/dados';

// O que não é permitido não aparece na app e, pedido à mão, é recusado pela API.

for (const account of ['voluntario', 'organizador'] as const) {
  test(`${account} não tem Resumo nem Pessoas na barra, e os endereços não abrem`, async ({ as }) => {
    const page = await as(account, '/campaigns');
    await expect(page.getByRole('tab', { name: 'Perfil' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Resumo' })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Pessoas' })).toHaveCount(0);
    for (const [path, title] of [['/dashboard', 'Resumo'], ['/people', 'Pessoas'], ['/requests', 'Pedidos'], [`/people/${testId(1, 905)}`, 'Perfil da pessoa'], [`/people/${testId(1, 905)}/block`, 'Bloquear conta']]) {
      await page.goto(path);
      await expect(page.getByRole('heading').first()).toBeVisible();
      await expect(heading(page, title)).toHaveCount(0);
    }
  });

  test(`a API recusa a ${account} o que é da administração`, async ({ api }) => {
    const target = testId(1, 905);
    const calls: [string, string, unknown?][] = [
      ['GET', '/users'],
      ['GET', `/users/${target}`],
      ['PATCH', `/users/${target}`, { role: 'admin' }],
      ['PATCH', `/users/${target}`, { isBlocked: true, blockedReason: 'x' }],
      ['GET', `/users/${target}/registrations`],
      ['GET', '/organizer-requests'],
      ['PATCH', `/organizer-requests/${testId(5, 1)}`, { status: 'approved' }],
      ['GET', '/dashboards/attention'],
    ];
    for (const [method, path, body] of calls) expect((await api(account, method, path, body)).status, `${method} ${path}`).toBe(403);
  });
}

test('quem participa não vê como criar, editar nem gerir', async ({ as, data }) => {
  const campaign = await data.campaign();
  const idle = await data.beach();
  const page = await as('voluntario');
  await expect(button(page, idle.name)).toBeVisible();
  await expect(button(page, 'Nova praia')).toBeHidden();
  await pickBeach(page, idle.name);
  await expect(text(page, 'Ainda não há limpezas marcadas nesta praia.')).toBeVisible();
  await expect(button(page, `Editar ${idle.name}`)).toBeHidden();
  await expect(button(page, 'Criar limpeza aqui')).toBeHidden();
  await pickBeach(page, campaign.beach.name);
  await expect(button(page, `${campaign.title}. Ver a limpeza`)).toBeVisible();
  await expect(button(page, `Editar ${campaign.beach.name}`)).toBeHidden();
  await page.goto('/campaigns');
  await expect(button(page, 'Filtros')).toBeVisible();
  await expect(button(page, 'Nova limpeza')).toBeHidden();
  await page.goto(`/campaign/${campaign.id}`);
  await expect(heading(page, campaign.title)).toBeVisible();
  for (const name of ['Editar limpeza', 'Painel do dia', 'Pessoas', 'Eliminar limpeza', 'Cancelada']) await expect(button(page, name)).toBeHidden();
});

test('os endereços de gestão não abrem a quem participa', async ({ as, data }) => {
  const campaign = await data.campaign({ started: true });
  const page = await as('voluntario');
  const paths: [string, string][] = [['/campaign/new', 'Em que praia?'], ['/beach/new', 'Nova praia'], [`/beach/${campaign.beach.id}`, 'Editar praia'], ['/numbers', 'Números da Mariva'], ['/profile/entity', 'Grupo ou entidade'], [`/campaign/${campaign.id}/edit`, 'Editar limpeza'], [`/campaign/${campaign.id}/day`, 'Painel do dia'], [`/campaign/${campaign.id}/people`, 'Pessoas'], [`/campaign/${campaign.id}/summary`, 'Resumo da limpeza']];
  for (const [path, title] of paths) {
    await page.goto(path);
    await expect(page.getByRole('heading').first()).toBeVisible();
    await expect(heading(page, title)).toHaveCount(0);
  }
  // Registar resíduos abre, mas sem inscrição confirmada só explica porquê.
  await page.goto(`/campaign/${campaign.id}/collect`);
  await expect(text(page, 'Ainda não podes registar')).toBeVisible();
});

test('a API recusa a quem participa, a outro grupo e a quem não tem sessão mexer numa limpeza', async ({ api, data }) => {
  const campaign = await data.campaign({ people: ['falta'], started: true });
  const collection = await data.weigh(campaign, 2);
  const calls: [string, string, unknown?][] = [
    ['PATCH', `/campaigns/${campaign.id}`, { title: 'x', startDate: '2027-01-01', meetingTime: '09:00', status: 'cancelada' }],
    ['DELETE', `/campaigns/${campaign.id}`],
    ['PATCH', `/campaigns/${campaign.id}/registrations/${campaign.people.falta}`, { attendance: true }],
    ['POST', `/campaigns/${campaign.id}/waste-collections`, { beachId: campaign.beach.id, wasteId: PET, unitQuantity: 1, actualWeightKg: 1 }],
    ['DELETE', `/campaigns/${campaign.id}/waste-collections/${collection}`],
  ];
  for (const account of ['voluntario', 'organizador2', null] as const) {
    for (const [method, path, body] of calls) expect((await api(account, method, path, body)).status, `${account}: ${method} ${path}`).toBe(account ? 403 : 401);
  }
  const { body } = await api('admin', 'GET', `/campaigns/${campaign.id}`);
  expect(body).toMatchObject({ title: campaign.title, editStatus: 'em_progresso' });
  expect(Number(body.metrics.totalImpactWeightKg)).toBe(2);
});

test('a API recusa a quem participa criar limpezas e mexer em praias', async ({ api, data }) => {
  const beach = await data.beach();
  const values = { name: 'x', district: 'porto', municipality: 'Porto', latitude: 41, longitude: -8 };
  expect((await api('voluntario', 'POST', '/campaigns', { title: 'x', district: 'porto', beachIds: [beach.id], startDate: '2027-01-01', meetingTime: '09:00', status: 'aberta_inscricoes' })).status).toBe(403);
  expect((await api('voluntario', 'POST', '/beaches', values)).status).toBe(403);
  expect((await api('voluntario', 'PATCH', `/beaches/${beach.id}`, values)).status).toBe(403);
  expect((await api('voluntario', 'DELETE', `/beaches/${beach.id}`)).status).toBe(403);
  expect((await api('organizador', 'GET', `/beaches/${beach.id}`)).body.name).toBe(beach.name);
});

test('na API, um resíduo com recolhas não se elimina e um eliminado volta com o mesmo nome', async ({ api, data }) => {
  const [{ category, categoryId = category?.id }] = (await api('admin', 'GET', '/waste-items')).body.data;
  const values = { name: unique('Resíduo'), categoryId, unit: 'unit' };
  const { status, body } = await api('admin', 'POST', '/waste-items', values);
  expect(status).toBe(201);
  expect((await api('admin', 'DELETE', `/waste-items/${body.id}`)).status).toBe(204);
  const again = await api('admin', 'POST', '/waste-items', values);
  expect(again.status).toBe(201);
  expect(again.body.id).toBe(body.id);
  const campaign = await data.campaign({ started: true });
  const collection = { beachId: campaign.beach.id, wasteId: body.id, actualWeightKg: 1 };
  expect((await api('organizador', 'POST', `/campaigns/${campaign.id}/waste-collections`, { ...collection, unitQuantity: 1.5 })).status).toBe(400);
  await data.weigh(campaign, 1, body.id);
  expect((await api('admin', 'DELETE', `/waste-items/${body.id}`)).status).toBe(409);
});
