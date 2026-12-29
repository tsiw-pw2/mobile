import { button, expect, heading, test, text } from './dados';

const NAME = 'Marta Lopes';

test('marca e desmarca uma presença', async ({ as, api, data }) => {
  const campaign = await data.campaign({ people: ['amanha'], started: true });
  const attendance = async () => (await api('organizador', 'GET', `/campaigns/${campaign.id}/registrations`)).body.data[0].attendance;
  const page = await as('organizador', `/campaign/${campaign.id}/people`);
  await expect(text(page, NAME)).toBeVisible();
  await button(page, 'Marcar').click();
  await expect(text(page, '1 inscrito, 1 presente')).toBeVisible();
  // Quem já chegou não se retira por engano.
  await expect(button(page, `Retirar ${NAME}`)).toBeHidden();
  expect(await attendance()).toBe(true);
  await button(page, 'Presente').click();
  await expect(text(page, '1 inscrito, 0 presentes')).toBeVisible();
  await expect(button(page, 'Marcar')).toBeVisible();
  expect(await attendance()).toBe(false);
});

test('confirma uma inscrição pendente', async ({ as, api, data }) => {
  const campaign = await data.campaign({ people: ['amanha'] });
  await api('organizador', 'PATCH', `/campaigns/${campaign.id}/registrations/${campaign.people.amanha}`, { status: 0 });
  const page = await as('organizador', `/campaign/${campaign.id}/people`);
  await expect(text(page, 'À espera da tua confirmação')).toBeVisible();
  await button(page, 'Confirmar').click();
  await expect(button(page, 'Marcar')).toBeVisible();
  expect((await api('organizador', 'GET', `/campaigns/${campaign.id}/registrations`)).body.data[0].status).toBe(1);
});

test('retira uma pessoa, depois de confirmar, e volta a aceitá-la', async ({ as, api, data }) => {
  const campaign = await data.campaign({ people: ['amanha'] });
  const status = async () => (await api('organizador', 'GET', `/campaigns/${campaign.id}/registrations`)).body.data[0].status;
  const page = await as('organizador', `/campaign/${campaign.id}/people`);
  await button(page, `Retirar ${NAME}`).click();
  await expect(heading(page, `Retirar ${NAME}?`)).toBeVisible();
  await button(page, 'Voltar').last().click();
  await expect(heading(page, `Retirar ${NAME}?`)).toBeHidden();
  expect(await status()).toBe(1);
  await button(page, `Retirar ${NAME}`).click();
  await button(page, 'Retirar').click();
  await expect(button(page, 'Inscrição retirada')).toBeVisible();
  await expect(text(page, 'Inscrição cancelada')).toBeVisible();
  await expect(text(page, '0 inscritos, 0 presentes')).toBeVisible();
  expect(await status()).toBe(2);
  await button(page, 'Repor').click();
  await expect(text(page, '1 inscrito, 0 presentes')).toBeVisible();
});

test('repor uma pessoa numa limpeza cheia é recusado, com explicação', async ({ as, api, data }) => {
  const campaign = await data.campaign({ people: ['amanha', 'resultado'] });
  await api('organizador', 'PATCH', `/campaigns/${campaign.id}/registrations/${campaign.people.amanha}`, { status: 2 });
  const { body } = await api('organizador', 'GET', `/campaigns/${campaign.id}`);
  await api('organizador', 'PATCH', `/campaigns/${campaign.id}`, { title: body.title, startDate: body.startDate, endDate: body.endDate, meetingTime: '09:00', status: body.editStatus, vacancies: 1 });
  const page = await as('organizador', `/campaign/${campaign.id}/people`);
  await button(page, 'Repor').click();
  await expect(text(page, 'Não foi possível')).toBeVisible();
  await expect(text(page, /já não tem vagas/)).toBeVisible();
});

test('sem inscritos, explica quando aparecem', async ({ as, data }) => {
  const campaign = await data.campaign();
  const page = await as('organizador', `/campaign/${campaign.id}/people`);
  await expect(text(page, 'Ainda ninguém se inscreveu')).toBeVisible();
});

test('uma lista com 55 pessoas carrega até ao fim', async ({ as, api }) => {
  const { body } = await api('organizador', 'GET', '/campaigns?q=Caparica');
  const id = body.data[0].id;
  const page = await as('organizador', `/campaign/${id}/people`);
  await expect(text(page, '55 inscritos, 0 presentes')).toBeVisible();
  const names = page.getByRole('button', { name: /^Retirar / });
  await expect(names.first()).toBeVisible();
  await expect.poll(async () => {
    await page.mouse.move(200, 500);
    await page.mouse.wheel(0, 3000);
    return names.count();
  }).toBe(55);
});

test('se a API falhar ao marcar, avisa e a pessoa continua por marcar', async ({ as, data }) => {
  const campaign = await data.campaign({ people: ['amanha'], started: true });
  const page = await as('organizador', `/campaign/${campaign.id}/people`);
  await page.route(/\/registrations\/[^/]+$/, (route) => route.abort());
  await button(page, 'Marcar').click();
  await expect(text(page, 'Não foi possível')).toBeVisible();
  await button(page, 'Fechar').last().click();
  await expect(button(page, 'Marcar')).toBeVisible();
});

test('uma inscrição cancelada não se marca como presente', async ({ as, api, data }) => {
  const campaign = await data.campaign({ people: ['amanha'], started: true });
  const path = `/campaigns/${campaign.id}/registrations/${campaign.people.amanha}`;
  await api('organizador', 'PATCH', path, { status: 2 });
  const page = await as('organizador', `/campaign/${campaign.id}/people`);
  await expect(text(page, 'Inscrição cancelada')).toBeVisible();
  await expect(button(page, 'Marcar')).toBeHidden();
  const answer = await api('organizador', 'PATCH', path, { attendance: true });
  expect(answer.status).toBe(409);
  expect(answer.body.errors.code).toEqual(['registration_cancelled']);
});
