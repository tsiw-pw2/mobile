import type { Page } from '@playwright/test';
import { button, expect, field, heading, send, test, testId, text } from '../organizador/dados';

const search = (page: Page) => page.getByPlaceholder('Nome ou email');
const USERS = /\/users\?/;

async function filter(page: Page, group: string) {
  await button(page, 'Filtrar pessoas').click();
  await page.getByRole('radio', { name: group, exact: true }).click();
  await expect(page.getByRole('radio', { name: group, exact: true })).toBeHidden();
}

test('pesquisa pelo nome e pelo email e abre a ficha', async ({ as }) => {
  const page = await as('admin', '/people');
  await search(page).fill('Diogo Ramos');
  await expect(button(page, /^Diogo Ramos, /)).toBeVisible();
  await expect(button(page, /^Bruno Seixas, /)).toBeHidden();
  await search(page).fill('falta@demo.pt');
  await button(page, /^Bruno Seixas, /).click();
  await expect(heading(page, 'Perfil da pessoa')).toBeVisible();
  await expect(text(page, 'falta@demo.pt')).toBeVisible();
  await button(page, 'Voltar').click();
  await expect(search(page)).toHaveValue('falta@demo.pt');
});

test('uma pesquisa sem resultados explica o que fazer', async ({ as }) => {
  const page = await as('admin', '/people');
  await search(page).fill('zzzz');
  await expect(text(page, 'Ninguém com esse nome')).toBeVisible();
});

test('filtra por cargo e por contas bloqueadas', async ({ as }) => {
  const page = await as('admin', '/people');
  await filter(page, 'Organizadores');
  await expect(text(page, 'Organizadores')).toBeVisible();
  await search(page).fill('Associação Costa Limpa');
  await expect(button(page, /^Associação Costa Limpa, .*Organiza$/)).toBeVisible();
  await filter(page, 'Voluntários');
  await expect(text(page, 'Ninguém com esse nome')).toBeVisible();
  await search(page).fill('Nuno Farinha');
  await filter(page, 'Contas bloqueadas');
  await expect(button(page, /^Nuno Farinha, .*Bloqueada$/)).toBeVisible();
  await search(page).fill('');
  await filter(page, 'Administradores');
  await expect(button(page, /, A tua conta, Admin\.$/)).toBeVisible();
  await filter(page, 'Toda a gente');
  await expect(text(page, 'Administradores')).toBeHidden();
});

test('um grupo sem ninguém diz para mudar o filtro', async ({ as }) => {
  const page = await as('admin', '/people');
  await expect(button(page, 'Filtrar pessoas')).toBeVisible();
  await page.route(/\/users\?.*group=blocked/, async (route) => route.fulfill({ response: await route.fetch(), json: { data: [], page: 1, pageSize: 20, total: 0 } }));
  await filter(page, 'Contas bloqueadas');
  await expect(text(page, 'Não há ninguém neste grupo')).toBeVisible();
});

test('a lista de pessoas carrega até ao fim ao deslizar', async ({ as, api }) => {
  // A última pessoa da última página.
  const first = (await api('admin', 'GET', '/users?group=volunteer&pageSize=20')).body;
  const last = Math.ceil(first.total / first.pageSize);
  expect(last).toBeGreaterThan(1);
  const page = await as('admin', '/people');
  await filter(page, 'Voluntários');
  const loaded = page.waitForResponse((r) => r.url().includes('group=volunteer') && r.url().includes(`page=${last}`));
  await page.mouse.move(200, 400);
  let done = false;
  void loaded.then(() => (done = true));
  await expect
    .poll(async () => {
      await page.mouse.wheel(0, 3000);
      return done;
    })
    .toBe(true);
  expect((await loaded).status()).toBe(200);
});

test('a lista de pessoas sem ligação deixa tentar outra vez', async ({ as }) => {
  const page = await as('admin', '/campaigns');
  await page.route(USERS, (route) => route.abort());
  await page.goto('/people');
  await expect(text(page, 'Sem ligação').first()).toBeVisible();
  await page.unroute(USERS);
  await button(page, 'Tentar outra vez').click();
  await expect(page.getByText(/^\d+ limpezas?$/).first()).toBeVisible();
});

test('muda o cargo de uma pessoa, só depois de confirmar', async ({ as, api, data }) => {
  const person = await data.person();
  const role = async () => (await api('admin', 'GET', `/users/${person.id}`)).body.role;
  const page = await as('admin', `/people/${person.id}`);
  await button(page, 'Organizador').click();
  await expect(heading(page, 'Pessoa passa a organizar?')).toBeVisible();
  await expect(text(page, 'Vai poder criar limpezas e praias. Tem de voltar a entrar na conta.')).toBeVisible();
  await button(page, 'Cancelar').click();
  await expect(heading(page, 'Pessoa passa a organizar?')).toBeHidden();
  expect(await role()).toBe('volunteer');
  for (const [chip, question, expected] of [
    ['Organizador', 'Pessoa passa a organizar?', 'organizer'],
    ['Admin.', 'Pessoa passa a administrar?', 'admin'],
    ['Voluntário', 'Pessoa deixa de organizar?', 'volunteer'],
  ]) {
    await button(page, chip).click();
    await expect(heading(page, question)).toBeVisible();
    await button(page, 'Mudar cargo').click();
    await expect(button(page, 'Cargo mudado')).toBeVisible();
    await expect(heading(page, question)).toBeHidden();
    expect(await role()).toBe(expected);
  }
  // A sessão antiga deixa de valer: o cargo vai no token.
  expect((await send(person.token, 'GET', '/users/me')).status).toBe(401);
});

test('bloqueia uma conta com motivo, que a pessoa vê ao entrar, e desbloqueia-a', async ({ as, api, data, browser }) => {
  const person = await data.person();
  const page = await as('admin', `/people/${person.id}`);
  await button(page, 'Bloquear conta').click();
  await expect(text(page, 'Porque bloqueias esta conta?')).toBeVisible();
  await button(page, 'Bloquear conta').click();
  await expect(text(page, 'Escreve o motivo, para a pessoa perceber.')).toBeVisible();
  await button(page, 'Falta várias vezes').click();
  await expect(field(page, 'Mensagem para a pessoa')).toHaveValue('Faltaste a várias limpezas sem avisar.');
  await button(page, 'Outro').click();
  await expect(field(page, 'Mensagem para a pessoa')).toHaveValue('');
  await field(page, 'Mensagem para a pessoa').fill('Usaste a conta de outra pessoa.');
  await button(page, 'Bloquear conta').click();
  await expect(button(page, 'Conta bloqueada')).toBeVisible();
  await expect(heading(page, 'Perfil da pessoa')).toBeVisible();
  await expect(text(page, /^Bloqueada a /)).toBeVisible();
  await expect(text(page, 'Usaste a conta de outra pessoa.')).toBeVisible();

  const context = await browser.newContext({ baseURL: new URL(page.url()).origin });
  const other = await context.newPage();
  await other.goto('/login');
  await field(other, 'Email').fill(person.email);
  await other.getByLabel('Palavra-passe', { exact: true }).fill(person.password);
  await button(other, 'Entrar').click();
  await expect(text(other, 'A tua conta está bloqueada. Motivo: Usaste a conta de outra pessoa.')).toBeVisible();
  await context.close();

  await button(page, 'Desbloquear conta').click();
  await expect(button(page, 'Bloquear conta')).toBeVisible();
  await expect(text(page, /^Bloqueada a /)).toBeHidden();
  expect((await api('admin', 'GET', `/users/${person.id}`)).body.isBlocked).toBe(false);
});

test('sair de bloquear conta não bloqueia ninguém', async ({ as, api }) => {
  const id = testId(1, 50);
  const page = await as('admin', `/people/${id}`);
  await button(page, 'Bloquear conta').click();
  await button(page, 'Conta falsa').click();
  await button(page, 'Voltar').click();
  await expect(heading(page, 'Perfil da pessoa')).toBeVisible();
  expect((await api('admin', 'GET', `/users/${id}`)).body.isBlocked).toBe(false);
});

test('a ficha leva às limpezas em que esteve e às que organizou', async ({ as, api, data }) => {
  const campaign = await data.campaign({ by: 'organizador2', people: ['resultado'], started: true, status: 'concluida' });
  await api('admin', 'PATCH', `/campaigns/${campaign.id}/registrations/${campaign.people.resultado}`, { attendance: true });
  const page = await as('admin', `/people/${testId(1, 905)}`);
  await button(page, 'Limpezas em que esteve').click();
  await button(page, campaign.title).click();
  await expect(heading(page, campaign.title)).toBeVisible();
  await page.goto(`/people/${testId(1, 903)}`);
  await button(page, 'Limpezas que organizou').click();
  await expect(heading(page, 'Limpezas que organizou')).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Limpeza|Dunas|Falésia)/ }).first()).toBeVisible();
});

test('quem ainda não esteve em nenhuma tem a lista vazia explicada', async ({ as }) => {
  const page = await as('admin', `/people/${testId(1, 901)}/campaigns?kind=attended`);
  await expect(text(page, 'Ainda não esteve em nenhuma')).toBeVisible();
  await page.goto(`/people/${testId(1, 901)}/campaigns?kind=organized`);
  await expect(text(page, 'Ainda não organizou nenhuma')).toBeVisible();
});

for (const [total, message] of [
  [1, 'Escolhe outra antes de mudares de cargo.'],
  [2, 'Só outra pessoa que administre pode mudar o teu cargo.'],
] as const) {
  test(`com ${total} a administrar, não muda o próprio cargo nem se bloqueia`, async ({ as, api }) => {
    const { body: me } = await api('admin', 'GET', '/users/me');
    const page = await as('admin');
    await page.route(/\/users\?.*group=admin/, async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, json: { ...(await response.json()), total } });
    });
    await page.goto(`/people/${me.id}`);
    await expect(text(page, message)).toBeVisible();
    for (const chip of ['Voluntário', 'Organizador', 'Admin.']) await expect(button(page, chip)).toBeDisabled();
    await expect(button(page, 'Bloquear conta')).toBeHidden();
    expect((await api('admin', 'PATCH', `/users/${me.id}`, { role: 'volunteer' })).status).toBe(403);
    expect((await api('admin', 'PATCH', `/users/${me.id}`, { isBlocked: true, blockedReason: 'x' })).status).toBe(403);
  });
}
