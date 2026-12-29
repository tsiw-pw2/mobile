import { button, day, expect, field, heading, PET, test, text, unique } from './dados';

test('edita os dados de uma limpeza', async ({ as, api, data }) => {
  const campaign = await data.campaign();
  const title = unique('Nome novo');
  const page = await as('organizador', `/campaign/${campaign.id}`);
  await button(page, 'Editar limpeza').click();
  await expect(field(page, 'Nome')).toHaveValue(campaign.title);
  await expect(field(page, 'Dia')).toHaveValue(day(10));
  await field(page, 'Nome').fill(title);
  await field(page, 'Dia').fill(day(12));
  await field(page, 'Início').fill('08:15');
  await field(page, 'Vagas').fill('');
  await field(page, 'Ponto de encontro').fill('Capela');
  await button(page, 'Guardar').click();
  await expect(button(page, 'Guardado')).toBeVisible();
  await expect(heading(page, title)).toBeVisible();
  await expect(text(page, 'Sem limite de vagas')).toBeVisible();
  const { body } = await api('organizador', 'GET', `/campaigns/${campaign.id}`);
  expect(body).toMatchObject({ title, startDate: day(12), endDate: day(12), vacancies: null, meetingLocation: 'Capela' });
  expect(body.meetingTime).toContain('08:15');
});

test('ao editar, os campos em falta ou errados dizem o que corrigir', async ({ as, data }) => {
  const campaign = await data.campaign();
  const page = await as('organizador', `/campaign/${campaign.id}/edit`);
  await field(page, 'Nome').fill('');
  await field(page, 'Ponto de encontro').fill('');
  await field(page, 'Vagas').fill('0');
  await field(page, 'Fim').fill('08:00');
  await field(page, 'Último dia, se durar vários').fill(day(2));
  await button(page, 'Guardar').click();
  for (const message of ['Escreve o nome da limpeza.', 'Escreve o ponto de encontro.', 'Indica um número entre 1 e 100 000.', 'O fim tem de ser depois do início.', 'O último dia não pode ser antes do primeiro.']) {
    await expect(text(page, message)).toBeVisible();
  }
});

test('não deixa baixar as vagas para menos do que os inscritos', async ({ as, api, data }) => {
  const campaign = await data.campaign({ people: ['cancelada', 'resultado'] });
  const page = await as('organizador', `/campaign/${campaign.id}/edit`);
  await field(page, 'Vagas').fill('1');
  await button(page, 'Guardar').click();
  await expect(text(page, 'Já há 2 inscritos. Indica 2 vagas ou mais.')).toBeVisible();
  await expect(heading(page, 'Editar limpeza')).toBeVisible();
  expect((await api('organizador', 'GET', `/campaigns/${campaign.id}`)).body.vacancies).toBe(40);
});

test('mudar o estado pede confirmação e só muda depois dela', async ({ as, api, data }) => {
  const campaign = await data.campaign();
  const page = await as('organizador', `/campaign/${campaign.id}`);
  const status = async () => (await api('organizador', 'GET', `/campaigns/${campaign.id}`)).body.editStatus;
  await button(page, 'Inscrições encerradas').click();
  await expect(heading(page, 'Passar a «Inscrições encerradas»?')).toBeVisible();
  await button(page, 'Voltar').last().click();
  await expect(button(page, 'Mudar estado')).toBeHidden();
  expect(await status()).toBe('aberta_inscricoes');
  await button(page, 'Inscrições encerradas').click();
  await button(page, 'Mudar estado').click();
  await expect(button(page, 'Estado mudado')).toBeVisible();
  await expect(button(page, 'Estado mudado')).toBeHidden();
  expect(await status()).toBe('encerrada_inscricoes');
});

test('cancelar uma limpeza tira-a do mapa e quem estava inscrito vê que foi cancelada', async ({ as, api, data }) => {
  const campaign = await data.campaign({ people: ['cancelada'] });
  const page = await as('organizador', `/campaign/${campaign.id}`);
  await button(page, 'Cancelada').click();
  await expect(heading(page, 'Cancelar a limpeza?')).toBeVisible();
  await expect(text(page, 'Sai do mapa e quem está inscrito vê o aviso quando abre a app. Os dados ficam guardados.')).toBeVisible();
  await button(page, 'Cancelar limpeza').click();
  await expect(button(page, 'Limpeza cancelada')).toBeVisible();
  expect((await api('cancelada', 'GET', `/campaigns/${campaign.id}`)).body.editStatus).toBe('cancelada');
  const map = await api(null, 'GET', '/campaigns/public-map');
  expect(map.body.items.some((pin: { campaignId: string }) => pin.campaignId === campaign.id)).toBe(false);
});

test('numa limpeza cancelada já não se recebe gente nem se pesa, mas continua a editar-se', async ({ as, api, data }) => {
  const campaign = await data.campaign({ started: true, status: 'cancelada' });
  const page = await as('organizador', `/campaign/${campaign.id}`);
  await expect(button(page, 'Editar limpeza')).toBeVisible();
  await expect(button(page, 'Pessoas')).toBeVisible();
  for (const name of ['Como chegar', 'Painel do dia', 'Resumo', 'Registar resíduos']) await expect(button(page, name)).toBeHidden();
  const answer = await api('organizador', 'POST', `/campaigns/${campaign.id}/waste-collections`, { beachId: campaign.beach.id, wasteId: PET, unitQuantity: 1, actualWeightKg: 1 });
  expect(answer.status).toBe(409);
  expect(answer.body.errors.code).toEqual(['campaign_cancelled']);
});

test('uma limpeza cancelada pode voltar a abrir', async ({ as, api, data }) => {
  const campaign = await data.campaign({ status: 'cancelada' });
  const page = await as('organizador', `/campaign/${campaign.id}`);
  await button(page, 'Inscrições abertas').click();
  await button(page, 'Mudar estado').click();
  await expect(button(page, 'Estado mudado')).toBeVisible();
  await expect(button(page, 'Painel do dia')).toBeVisible();
  expect((await api('organizador', 'GET', `/campaigns/${campaign.id}`)).body.editStatus).toBe('aberta_inscricoes');
});

test('uma limpeza concluída não reabre, mas o resto continua a editar-se', async ({ as, api, data }) => {
  const campaign = await data.campaign({ started: true, status: 'concluida' });
  const title = unique('Concluída com outro nome');
  const page = await as('organizador', `/campaign/${campaign.id}`);
  await expect(button(page, 'Eliminar limpeza')).toBeVisible();
  for (const name of ['Inscrições abertas', 'Em progresso', 'Cancelada', 'Planeada']) await expect(button(page, name)).toBeHidden();
  await button(page, 'Editar limpeza').click();
  await field(page, 'Nome').fill(title);
  await button(page, 'Guardar').click();
  await expect(button(page, 'Guardado')).toBeVisible();
  await expect(heading(page, title)).toBeVisible();
  const { body } = await api('organizador', 'GET', `/campaigns/${campaign.id}`);
  expect(body).toMatchObject({ title, editStatus: 'concluida' });
  const answer = await api('organizador', 'PATCH', `/campaigns/${campaign.id}`, { title, startDate: body.startDate, endDate: body.endDate, meetingTime: '09:00', status: 'em_progresso' });
  expect(answer.status).toBe(409);
  expect(answer.body.errors.code).toEqual(['campaign_completed']);
});

test('as fotografias só se juntam depois de a limpeza começar', async ({ as, data }) => {
  const before = await data.campaign();
  const after = await data.campaign({ started: true });
  const page = await as('organizador', `/campaign/${before.id}?tab=collections`);
  await expect(text(page, 'Ainda não há pesos registados.')).toBeVisible();
  await expect(button(page, 'Tirar fotografia')).toBeHidden();
  await page.goto(`/campaign/${after.id}?tab=collections`);
  await expect(button(page, 'Tirar fotografia')).toBeVisible();
  await expect(button(page, 'Escolher')).toBeVisible();
});

test('eliminar uma limpeza pede confirmação, e desaparece', async ({ as, api, data }) => {
  const campaign = await data.campaign();
  const page = await as('organizador', '/campaigns');
  await page.getByPlaceholder('Nome da limpeza').fill(campaign.title);
  await button(page, new RegExp(`^${campaign.title}, `)).click();
  await button(page, 'Eliminar limpeza').click();
  await expect(heading(page, 'Eliminar a limpeza?')).toBeVisible();
  await button(page, 'Voltar').last().click();
  await expect(heading(page, 'Eliminar a limpeza?')).toBeHidden();
  await button(page, 'Eliminar limpeza').click();
  await button(page, 'Eliminar').click();
  await expect(button(page, 'Limpeza eliminada')).toBeVisible();
  await expect(heading(page, 'Limpezas')).toBeVisible();
  await expect(text(page, 'Nada com esses filtros')).toBeVisible();
  expect((await api('organizador', 'GET', `/campaigns/${campaign.id}`)).status).toBe(404);
});

test('uma limpeza de outro grupo não mostra opções de gestão', async ({ as, api, data }) => {
  const campaign = await data.campaign({ by: 'organizador2' });
  const page = await as('organizador', `/campaign/${campaign.id}`);
  await expect(heading(page, campaign.title)).toBeVisible();
  for (const name of ['Editar limpeza', 'Painel do dia', 'Pessoas', 'Eliminar limpeza', 'Cancelada']) await expect(button(page, name)).toBeHidden();
  expect((await api('organizador', 'DELETE', `/campaigns/${campaign.id}`)).status).toBe(403);
});

for (const path of ['day', 'people', 'checkin', 'collect', 'summary', 'edit']) {
  test(`a página /${path} de uma limpeza de outro grupo diz que não a organizas`, async ({ as, data }) => {
    const campaign = await data.campaign({ by: 'organizador2' });
    const page = await as('organizador', `/campaign/${campaign.id}/${path}`);
    // Registar resíduos também é de quem está inscrito: a explicação é outra.
    await expect(text(page, path === 'collect' ? 'Ainda não podes registar' : 'Não organizas esta limpeza')).toBeVisible();
  });
}

test('avisa quantas inscrições esperam pela confirmação', async ({ as, api, data }) => {
  const campaign = await data.campaign({ people: ['cancelada'] });
  await api('organizador', 'PATCH', `/campaigns/${campaign.id}/registrations/${campaign.people.cancelada}`, { status: 0 });
  const page = await as('organizador', `/campaign/${campaign.id}`);
  await expect(text(page, '1 à espera da tua confirmação')).toBeVisible();
});

test('uma limpeza concluída troca o painel do dia pelo resumo', async ({ as, data }) => {
  const campaign = await data.campaign({ started: true, status: 'concluida' });
  const page = await as('organizador', `/campaign/${campaign.id}`);
  await expect(button(page, 'Resumo')).toBeVisible();
  await expect(button(page, 'Registar resíduos')).toBeVisible();
  await expect(button(page, 'Painel do dia')).toBeHidden();
  await button(page, 'Resumo').click();
  await expect(heading(page, 'Resumo da limpeza')).toBeVisible();
});

test('oculta um comentário, que deixa de aparecer a quem participou, e volta a mostrá-lo', async ({ as, api, data }) => {
  const campaign = await data.campaign({ people: ['resultado'], started: true, status: 'concluida' });
  await api('resultado', 'POST', `/campaigns/${campaign.id}/comments`, { body: 'Havia pouco lixo.' });
  const seen = async () => (await api('resultado', 'GET', `/campaigns/${campaign.id}/comments`)).body.data.length;
  const page = await as('organizador', `/campaign/${campaign.id}`);
  await expect(text(page, 'Havia pouco lixo.')).toBeVisible();
  await button(page, 'Ocultar comentário').click();
  await expect(button(page, 'Mostrar comentário')).toBeVisible();
  expect(await seen()).toBe(0);
  await button(page, 'Mostrar comentário').click();
  await expect(button(page, 'Ocultar comentário')).toBeVisible();
  expect(await seen()).toBe(1);
});

test('os comentários carregam 20 de cada vez, ao deslizar', async ({ as, api, data }) => {
  const campaign = await data.campaign({ started: true, status: 'concluida' });
  for (let i = 1; i <= 25; i++) await api('organizador', 'POST', `/campaigns/${campaign.id}/comments`, { body: `Nota ${i}.` });
  const page = await as('organizador', `/campaign/${campaign.id}`);
  const notes = page.getByText(/^Nota \d+\.$/);
  await expect(notes).toHaveCount(20);
  await expect(button(page, 'Ver mais')).toHaveCount(0);
  await expect.poll(async () => {
    await page.mouse.move(200, 500);
    await page.mouse.wheel(0, 3000);
    return notes.count();
  }).toBe(25);
});

test('quem organiza também comenta', async ({ as, data }) => {
  const campaign = await data.campaign({ started: true, status: 'concluida' });
  const page = await as('organizador', `/campaign/${campaign.id}`);
  await expect(text(page, 'Ainda não há comentários.')).toBeVisible();
  await expect(button(page, 'Publicar')).toBeDisabled();
  await field(page, 'Escrever comentário').fill('Obrigado a quem veio.');
  await button(page, 'Publicar').click();
  await expect(field(page, 'Escrever comentário')).toHaveValue('');
  await expect(text(page, 'Obrigado a quem veio.')).toBeVisible();
});

test('apagar uma fotografia pede confirmação', async ({ as, data }) => {
  const campaign = await data.campaign({ started: true });
  // As fotografias só se juntam no telemóvel: a lista e o pedido de apagar são simulados.
  let photos = [{ id: 'f1', url: '/uploads/teste.png', createdAt: new Date().toISOString() }];
  const page = await as('organizador');
  await page.route(/\/photos(\/f1)?$/, async (route) => {
    const headers = { 'Access-Control-Allow-Origin': new URL(page.url()).origin, 'Access-Control-Allow-Credentials': 'true' };
    if (route.request().method() !== 'DELETE') return route.fulfill({ json: { items: photos }, headers });
    photos = [];
    return route.fulfill({ status: 204, headers });
  });
  await page.goto(`/campaign/${campaign.id}?tab=collections`);
  await button(page, 'Fotografia 1 de 1').click();
  await expect(heading(page, 'Apagar esta fotografia?')).toBeVisible();
  await button(page, 'Apagar').click();
  await expect(button(page, 'Fotografia 1 de 1')).toBeHidden();
  await expect(text(page, 'Junta fotografias do que recolheram. Quem participou também as vê.')).toBeVisible();
});
