import { button, expect, field, heading, pickBeach, test, text } from './dados';

test('ao escolher uma praia com limpeza, o lápis abre a edição da praia', async ({ as, data }) => {
  const { beach } = await data.campaign();
  const page = await as('organizador');
  await pickBeach(page, beach.name);
  await expect(text(page, /, 40 vagas$/)).toBeVisible();
  await button(page, `Editar ${beach.name}`).click();
  await expect(heading(page, 'Editar praia')).toBeVisible();
  await expect(field(page, 'Nome')).toHaveValue(beach.name);
  await button(page, 'Voltar').click();
  await expect(heading(page, 'Praias')).toBeVisible();
});

test('ao escolher uma praia sem limpezas, o lápis também aparece e abre a edição', async ({ as, data }) => {
  const beach = await data.beach();
  const page = await as('organizador');
  await pickBeach(page, beach.name);
  await expect(text(page, 'Matosinhos, Porto')).toBeVisible();
  await button(page, `Editar ${beach.name}`).click();
  await expect(field(page, 'Nome')).toHaveValue(beach.name);
});

test('criar limpeza a partir de uma praia sem limpezas salta o passo da praia', async ({ as, data }) => {
  const beach = await data.beach();
  const page = await as('organizador');
  await pickBeach(page, beach.name);
  await button(page, 'Criar limpeza aqui').click();
  await expect(heading(page, 'Em que dia?')).toBeVisible();
  await expect(text(page, beach.name).last()).toBeVisible();
});

test('a folha da limpeza abre a meio, expande e leva à campanha', async ({ as, data }) => {
  const campaign = await data.campaign({ information: 'Trazer calçado fechado.' });
  const page = await as('organizador');
  await pickBeach(page, campaign.beach.name);
  await button(page, `${campaign.title}. Ver a limpeza`).click();
  await expect(heading(page, campaign.title)).toBeVisible();
  // Quem organiza gere a limpeza, não se inscreve por aqui.
  await expect(button(page, 'Ver a campanha')).toBeVisible();
  await expect(button(page, 'Criar limpeza aqui')).toBeHidden();
  await button(page, 'Ver mais').click();
  await expect(text(page, 'Trazer calçado fechado.')).toBeVisible();
  await expect(button(page, 'Criar limpeza aqui')).toBeVisible();
  await button(page, 'Página da campanha').click();
  await expect(button(page, 'Editar limpeza')).toBeVisible();
});

test('a folha da limpeza fecha no X e volta a mostrar a praia escolhida', async ({ as, data }) => {
  const campaign = await data.campaign();
  const page = await as('organizador');
  await pickBeach(page, campaign.beach.name);
  await button(page, `${campaign.title}. Ver a limpeza`).click();
  await button(page, 'Ver mais').click();
  await button(page, 'Fechar').click();
  await expect(button(page, 'Ver a campanha')).toBeHidden();
  await expect(button(page, `Editar ${campaign.beach.name}`)).toBeVisible();
  await button(page, 'Voltar ao mapa todo').click();
  await expect(button(page, `Editar ${campaign.beach.name}`)).toBeHidden();
});

test('uma praia com duas limpezas mostra a outra na folha', async ({ as, data }) => {
  const first = await data.campaign({ start: 5 });
  const second = await data.campaign({ start: 15, beaches: [first.beach] });
  const page = await as('organizador');
  await pickBeach(page, first.beach.name);
  await button(page, `${first.title}. Ver a limpeza`).click();
  await button(page, 'Ver mais').click();
  await button(page, second.title).click();
  await expect(heading(page, second.title)).toBeVisible();
});

test('a pesquisa encontra a praia pelo nome e mostra as ações de quem organiza', async ({ as, data }) => {
  const beach = await data.beach();
  const page = await as('organizador');
  await page.getByPlaceholder('Praia ou concelho').click();
  await expect(heading(page, 'Procurar praia')).toBeVisible();
  await page.getByPlaceholder('Praia ou concelho').fill(beach.name.toUpperCase());
  await expect(text(page, 'Sem limpezas')).toHaveCount(1);
  await button(page, beach.name).click();
  await expect(button(page, 'Criar limpeza aqui')).toBeVisible();
});

test('no dia da limpeza, o mapa leva ao painel do dia', async ({ as, data }) => {
  await data.campaign({ started: true });
  const page = await as('organizador');
  await expect(text(page, /^É hoje, em /)).toBeVisible();
  await button(page, 'Abrir o painel do dia').click();
  await expect(heading(page, 'Painel do dia')).toBeVisible();
});

test('o botão + abre a página de nova praia', async ({ as }) => {
  const page = await as('organizador');
  await button(page, 'Nova praia').click();
  await expect(heading(page, 'Nova praia')).toBeVisible();
});

test('a lista do mapa mostra a limpeza e abre a folha', async ({ as, data }) => {
  const campaign = await data.campaign({ start: 1 });
  const page = await as('organizador');
  await button(page, 'Ver em lista').click();
  const card = button(page, campaign.title);
  // A meio do ecrã, para a pesquisa e a barra de baixo não o taparem.
  await card.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await card.click();
  await expect(button(page, 'Ver a campanha')).toBeVisible();
});
