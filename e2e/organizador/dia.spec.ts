import { button, expect, heading, test, text } from './dados';

test('o painel do dia abre o leitor, os resíduos e as pessoas', async ({ as, api, data }) => {
  const campaign = await data.campaign({ people: ['falta', 'resultado'], started: true });
  await api('organizador', 'PATCH', `/campaigns/${campaign.id}/registrations/${campaign.people.falta}`, { attendance: true });
  await data.weigh(campaign, 3.5);
  const page = await as('organizador', `/campaign/${campaign.id}`);
  await button(page, 'Painel do dia').click();
  await expect(text(page, /^É hoje, em .* 09:00 às 12:00, Junto ao farol$/)).toBeVisible();
  await button(page, 'Ler QR. 1 de 2 já chegaram').click();
  await expect(heading(page, 'Ler QR')).toBeVisible();
  await button(page, 'Fechar').click();
  await button(page, 'Registar resíduos. 3,5 kg até agora').click();
  await expect(heading(page, 'Registar resíduos')).toBeVisible();
  await button(page, 'Voltar').click();
  await button(page, 'Ver as pessoas').click();
  await expect(text(page, '2 inscritos, 1 presente')).toBeVisible();
});

test('antes de começar, não dá para pesar nem terminar', async ({ as, data }) => {
  const campaign = await data.campaign();
  const page = await as('organizador', `/campaign/${campaign.id}/day`);
  await expect(text(page, 'Podes registar quando a limpeza começar')).toBeVisible();
  await expect(button(page, /^Registar resíduos/)).toBeHidden();
  await expect(button(page, 'Terminar a limpeza')).toBeHidden();
  await page.goto(`/campaign/${campaign.id}/collect`);
  await expect(text(page, 'Ainda não começou')).toBeVisible();
});

test('sem câmara, explica para que serve e deixa marcar a presença à mão', async ({ as, data }) => {
  const campaign = await data.campaign({ people: ['falta'], started: true });
  const page = await as('organizador', `/campaign/${campaign.id}/checkin`);
  await expect(text(page, 'Precisamos da câmara')).toBeVisible();
  await button(page, 'Permitir câmara').click();
  // O browser dos testes recusa sempre a câmara. O aviso "A câmara está desligada" só existe no telemóvel.
  await expect(text(page, 'Só a usamos para ler o QR de quem chega.')).toBeVisible();
  await button(page, 'Marcar à mão').click();
  await expect(heading(page, 'Pessoas')).toBeVisible();
  await button(page, 'Marcar').click();
  await expect(button(page, 'Presente')).toBeVisible();
  await expect(text(page, '1 inscrito, 1 presente')).toBeVisible();
});

test('terminar com pesos pede confirmação e mostra o resumo', async ({ as, api, data }) => {
  const campaign = await data.campaign({ people: ['falta', 'resultado'], started: true });
  await api('organizador', 'PATCH', `/campaigns/${campaign.id}/registrations/${campaign.people.falta}`, { attendance: true });
  await data.weigh(campaign, 12.5);
  const page = await as('organizador', `/campaign/${campaign.id}/day`);
  await button(page, 'Terminar a limpeza').click();
  await expect(heading(page, 'Terminar a limpeza?')).toBeVisible();
  await button(page, 'Voltar').last().click();
  await expect(heading(page, 'Terminar a limpeza?')).toBeHidden();
  await button(page, 'Terminar a limpeza').click();
  await button(page, 'Terminar').click();
  await expect(button(page, 'Limpeza terminada')).toBeVisible();
  await expect(heading(page, 'Resumo da limpeza')).toBeVisible();
  await expect(text(page, '12,5 kg recolhidos')).toBeVisible();
  await expect(text(page, '1 de 2 inscritos apareceu')).toBeVisible();
  await expect(text(page, '3 horas de voluntariado')).toBeVisible();
  await expect(button(page, 'Partilhar resumo')).toBeVisible();
  expect((await api('organizador', 'GET', `/campaigns/${campaign.id}`)).body.editStatus).toBe('concluida');
  await button(page, /^1 de 2 inscritos apareceu/).click();
  await expect(heading(page, 'Pessoas')).toBeVisible();
});

test('terminar sem pesos propõe registá-los primeiro', async ({ as, api, data }) => {
  const campaign = await data.campaign({ started: true });
  const page = await as('organizador', `/campaign/${campaign.id}/day`);
  await button(page, 'Terminar a limpeza').click();
  await expect(heading(page, 'Terminar sem registar resíduos?')).toBeVisible();
  await button(page, 'Registar agora').click();
  await expect(text(page, 'O que recolheram?')).toBeVisible();
  expect((await api('organizador', 'GET', `/campaigns/${campaign.id}`)).body.editStatus).toBe('em_progresso');
});

test('terminar sem pesos mesmo assim mostra um resumo que leva a registá-los', async ({ as, api, data }) => {
  const campaign = await data.campaign({ started: true });
  const page = await as('organizador', `/campaign/${campaign.id}/day`);
  await button(page, 'Terminar a limpeza').click();
  await button(page, 'Terminar mesmo assim').click();
  await expect(button(page, 'Limpeza terminada')).toBeVisible();
  await expect(text(page, 'Ainda sem pesos')).toBeVisible();
  await expect(button(page, 'Partilhar resumo')).toBeHidden();
  expect((await api('organizador', 'GET', `/campaigns/${campaign.id}`)).body.editStatus).toBe('concluida');
  await button(page, 'Registar resíduos').click();
  await expect(text(page, 'O que recolheram?')).toBeVisible();
});

test('se a API falhar ao terminar, avisa e a limpeza continua por terminar', async ({ as, api, data }) => {
  const campaign = await data.campaign({ started: true });
  await data.weigh(campaign, 2);
  const page = await as('organizador', `/campaign/${campaign.id}/day`);
  await page.route((url) => url.pathname === `/campaigns/${campaign.id}`, (route) => (route.request().method() === 'PATCH' ? route.abort() : route.continue()));
  await button(page, 'Terminar a limpeza').click();
  await button(page, 'Terminar').click();
  await expect(text(page, 'Não foi possível')).toBeVisible();
  await button(page, 'Fechar').last().click();
  await expect(button(page, 'Terminar a limpeza')).toBeEnabled();
  expect((await api('organizador', 'GET', `/campaigns/${campaign.id}`)).body.editStatus).toBe('em_progresso');
});

test('numa limpeza concluída, o painel do dia leva ao resumo e o resumo à campanha', async ({ as, data }) => {
  const campaign = await data.campaign({ started: true, status: 'concluida' });
  const page = await as('organizador', `/campaign/${campaign.id}/day`);
  await expect(button(page, 'Terminar a limpeza')).toBeHidden();
  await button(page, 'Ver o resumo').click();
  await button(page, 'Ver a campanha').click();
  await expect(heading(page, campaign.title)).toBeVisible();
});

test('ver a campanha, no resumo, volta à página que já estava aberta', async ({ as, data }) => {
  const campaign = await data.campaign({ started: true, status: 'concluida' });
  const page = await as('organizador', '/campaigns');
  await page.getByPlaceholder('Nome da limpeza').fill(campaign.title);
  await button(page, 'Todas').click();
  await button(page, new RegExp(`^${campaign.title}, `)).click();
  await button(page, 'Resumo').click();
  await button(page, 'Ver a campanha').click();
  await expect(heading(page, campaign.title)).toBeVisible();
  // Um só Voltar chega à lista: não ficou uma segunda página da campanha por baixo.
  await button(page, 'Voltar').click();
  await expect(heading(page, 'Limpezas')).toBeVisible();
});

for (const path of ['day', 'collect']) {
  test(`numa limpeza cancelada, a página /${path} não deixa registar resíduos`, async ({ as, data }) => {
    // Acontece se alguém cancelar a limpeza noutro telemóvel com esta página aberta.
    const campaign = await data.campaign({ started: true, status: 'cancelada' });
    const page = await as('organizador', `/campaign/${campaign.id}/${path}`);
    await expect(button(page, 'Ver o resumo').or(text(page, 'Limpeza cancelada'))).toBeVisible();
    await expect(button(page, /^(Registar resíduos\.|Plástico, )/)).toHaveCount(0, { timeout: 3_000 });
  });
}
