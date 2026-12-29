import type { Page } from '@playwright/test';
import { button, campaignId, cutApi, drag, edit, field, heading, holdApi, mock, openSheet, settledY, text } from '../visitante/helpers';
import { expect, test } from './helpers';

// Folga para quando a máquina está ocupada.
test.describe.configure({ timeout: 60_000 });

const LIST = /^\/campaigns\?/;
const LECA = 'Limpeza em Leça da Palmeira';
const card = (page: Page, title: string) => page.getByRole('button', { name: new RegExp(`^${title}, `) }).filter({ visible: true });
const openFilters = async (page: Page) => {
  await button(page, /^Filtros/).click();
  await expect(heading(page, 'Filtros')).toBeVisible();
};
const pick = async (page: Page, list: string, option: string | RegExp) => {
  await button(page, list).click();
  await expect(heading(page, list)).toBeVisible();
  await page.getByRole('radio', { name: option }).click();
  await expect(heading(page, 'Filtros')).toBeVisible();
};

test.describe('Separador Limpezas', () => {
  test('abre nas "Abertas", da mais próxima para a mais distante, com as vagas', async ({ as }) => {
    const page = await as('voluntario');
    const first = page.waitForRequest((r) => LIST.test(new URL(r.url()).pathname + new URL(r.url()).search) && r.url().includes('status=aberta_inscricoes'));
    await page.goto('/campaigns');
    expect(Object.fromEntries(new URL((await first).url()).searchParams)).toMatchObject({ page: '1', pageSize: '10', order: 'soonest' });
    await expect(card(page, 'Limpeza em Espinho')).toContainText('Já começou');
    const titles = await page.getByRole('button', { name: /^(Manhã no Homem do Leme|Limpeza em Leça da Palmeira|Foz limpa|Gaia pela areia), / }).allTextContents();
    expect(titles.map((t) => t.match(/Homem|Leça|Foz limpa|Gaia pela/)?.[0])).toEqual(['Homem', 'Leça', 'Foz limpa', 'Gaia pela']);
    await expect(card(page, LECA)).toContainText(/Daqui a \d dias, às 10:00/);
    await expect(card(page, LECA)).toContainText(/vagas/);
    await expect(button(page, 'Nova limpeza')).toHaveCount(0);
  });

  for (const [state, title] of [['Todas', null], ['Em progresso', 'Limpeza de inverno na Azurara'], ['Concluídas', 'Limpeza de dezembro em Matosinhos'], ['Canceladas', 'Limpeza em Angeiras']] as const) {
    test(`"${state}" mostra só as limpezas desse estado`, async ({ as }) => {
      const page = await as('cancelada', '/campaigns');
      await expect(card(page, LECA)).toBeVisible();
      await button(page, state).click();
      if (title) {
        await expect(card(page, title).first()).toBeVisible();
        await expect(card(page, LECA)).toHaveCount(0);
      } else {
        await expect(page.getByText(/^\d+ limpezas$/)).toBeVisible();
        const total = Number((await page.getByText(/^\d+ limpezas$/).textContent())!.match(/\d+/)![0]);
        expect(total).toBeGreaterThan(20);
      }
    });
  }

  test('uma limpeza planeada já aceita inscrições', async ({ as }) => {
    const page = await as('voluntario', '/campaigns');
    await button(page, 'Planeadas').click();
    await card(page, 'Primavera em Mindelo').click();
    await button(page, 'Inscrever-me').click();
    await expect(page.getByText(/^Estás inscrit/).first()).toBeVisible();
    await expect(page).toHaveURL(/\/presence/);
  });

  test('"Encerradas" sem limpezas oferece os outros estados', async ({ as }) => {
    const page = await as('voluntario', '/campaigns');
    await edit(page, /status=encerrada/, (body) => Object.assign(body, { data: [], total: 0 }));
    await button(page, 'Encerradas').click();
    await expect(text(page, 'Nenhuma limpeza neste estado')).toBeVisible();
    await button(page, 'Ver em todos os estados').click();
    await expect(page.getByText(/^\d+ limpezas$/)).toBeVisible();
  });

  test('pesquisa pelo nome e explica quando não encontra', async ({ as }) => {
    const page = await as('voluntario', '/campaigns');
    await field(page, 'Nome da limpeza').fill('caparica');
    await expect(card(page, 'Grande limpeza da Caparica')).toBeVisible();
    await expect(card(page, LECA)).toHaveCount(0);
    await field(page, 'Nome da limpeza').fill('Berlenga');
    await expect(text(page, 'Nada com esses filtros')).toBeVisible();
    await button(page, 'Limpar pesquisa').click();
    await expect(card(page, LECA)).toBeVisible();
  });

  test('desliza para carregar mais limpezas', async ({ as }) => {
    const page = await as('voluntario', '/campaigns');
    await button(page, 'Concluídas').click();
    await expect(card(page, 'Limpeza de dezembro em Matosinhos').first()).toBeVisible();
    const second = page.waitForResponse((r) => /status=concluida/.test(r.url()) && /page=2/.test(r.url()));
    await page.mouse.move(190, 500);
    await page.mouse.wheel(0, 4000);
    expect((await second).ok()).toBe(true);
  });

  test('mostra que está a carregar', async ({ as }) => {
    const page = await as('voluntario');
    const release = await holdApi(page, LIST);
    await page.goto('/campaigns');
    await expect(page.getByLabel('A carregar').filter({ visible: true })).toBeVisible();
    release();
    await expect(card(page, LECA)).toBeVisible();
  });

  test('sem ligação, "Tentar outra vez" recupera a lista', async ({ as }) => {
    const page = await as('voluntario');
    const restore = await cutApi(page, LIST);
    await page.goto('/campaigns');
    await expect(text(page, 'Sem ligação')).toBeVisible();
    await restore();
    await button(page, 'Tentar outra vez').click();
    await expect(card(page, LECA)).toBeVisible();
  });

  test('ao perder a rede com a lista aberta, avisa e os dados ficam', async ({ as, context }) => {
    const page = await as('voluntario', '/campaigns');
    await expect(card(page, LECA)).toBeVisible();
    await context.setOffline(true);
    await expect(text(page, 'Sem ligação. Estes são os últimos dados.')).toBeVisible();
    await expect(card(page, LECA)).toBeVisible();
    await context.setOffline(false);
    await expect(text(page, 'Sem ligação. Estes são os últimos dados.')).toHaveCount(0);
  });
});

test.describe('Filtros das limpezas', () => {
  test('data: o botão do painel acompanha e o resumo mostra o filtro', async ({ as }) => {
    const page = await as('voluntario', '/campaigns');
    await openFilters(page);
    await expect(button(page, 'Limpar filtros')).toBeDisabled();
    await pick(page, 'Data', 'Próximos 7 dias');
    await expect(button(page, /^Ver \d+ limpezas$/)).toBeVisible();
    const label = await button(page, /^Ver \d+ limpezas$/).textContent();
    await button(page, label!).click();
    await expect(text(page, `${label!.replace('Ver ', '')}, próximos 7 dias`)).toBeVisible();
    await expect(button(page, 'Filtros: próximos 7 dias')).toBeVisible();
    await expect(card(page, LECA)).toBeVisible();
    await expect(card(page, 'Falésia sem plástico')).toHaveCount(0);
  });

  test('distrito: só mostra limpezas e praias desse distrito', async ({ as }) => {
    const page = await as('voluntario', '/campaigns');
    await openFilters(page);
    await pick(page, 'Distrito', 'Setúbal');
    await button(page, 'Praia').click();
    await expect(page.getByRole('radio', { name: /Costa da Caparica/ })).toBeVisible();
    await expect(page.getByRole('radio', { name: /Praia de Matosinhos/ })).toHaveCount(0);
    await button(page, 'Voltar').click();
    await button(page, /^Ver \d+ limpezas?$/).click();
    await expect(card(page, 'Grande limpeza da Caparica')).toBeVisible();
    await expect(card(page, LECA)).toHaveCount(0);
  });

  test('praia e distrito que não combinam: a praia sai', async ({ as }) => {
    const page = await as('voluntario', '/campaigns');
    await openFilters(page);
    await pick(page, 'Praia', /Praia de Leça da Palmeira/);
    await expect(text(page, 'Praia de Leça da Palmeira')).toBeVisible();
    await pick(page, 'Distrito', 'Setúbal');
    await expect(text(page, 'Todas as praias')).toBeVisible();
  });

  test('"Só as minhas" mostra as inscrições e "Limpar filtros" tira tudo', async ({ as }) => {
    const page = await as('voluntario', '/campaigns');
    await openFilters(page);
    await page.getByRole('switch', { name: 'Só as minhas' }).click();
    await expect(button(page, 'Ver 1 limpeza')).toBeVisible();
    await button(page, 'Ver 1 limpeza').click();
    await expect(card(page, 'Limpeza de janeiro em Matosinhos')).toBeVisible();
    await expect(card(page, LECA)).toHaveCount(0);
    await openFilters(page);
    await button(page, 'Limpar filtros').click();
    await expect(button(page, 'Limpar filtros')).toBeDisabled();
    await button(page, 'Fechar').click();
    await expect(card(page, LECA)).toBeVisible();
    await expect(button(page, 'Filtros')).toBeVisible();
  });

  test('sem resultados, explica e deixa limpar', async ({ as }) => {
    const page = await as('voluntario', '/campaigns');
    await openFilters(page);
    await pick(page, 'Distrito', 'Beja');
    await button(page, 'Nenhuma limpeza').click();
    await expect(text(page, 'Nada com esses filtros')).toBeVisible();
    await button(page, 'Limpar filtros').click();
    await expect(card(page, LECA)).toBeVisible();
  });

  test('o painel fecha a arrastar para baixo, e um arrasto pequeno volta ao sítio', async ({ as }) => {
    const page = await as('voluntario', '/campaigns');
    await openFilters(page);
    const y = await settledY(heading(page, 'Filtros'));
    await drag(page, y, 40);
    expect(Math.abs((await settledY(heading(page, 'Filtros'))) - y)).toBeLessThan(3);
    await drag(page, y, 200);
    await expect(heading(page, 'Filtros')).toHaveCount(0);
  });
});

test.describe('Inscrever e cancelar', () => {
  test('inscreve-se na folha, vê o bilhete, cancela e volta a inscrever-se', async ({ newAccount, newCampaign }) => {
    const [person, campaign] = [await newAccount('Eva Inscrita'), await newCampaign()];
    const page = await person.open();
    await openSheet(page, 'Praia de Monte Gordo', campaign.title);
    await expect(text(page, '0 de 10 inscritos')).toBeVisible();
    await button(page, 'Inscrever-me').click();
    await expect(heading(page, 'Estás inscrito')).toBeVisible();
    await button(page, 'Voltar ao mapa').click();
    await expect(heading(page, 'Praias')).toBeVisible();

    await page.goto(`/campaign/${campaign.id}`);
    await expect(text(page, '1 de 10 inscritos')).toBeVisible();
    await button(page, 'Cancelar inscrição').click();
    await expect(heading(page, 'Cancelar a inscrição?')).toBeVisible();
    await button(page, 'Voltar').click();
    await expect(heading(page, 'Cancelar a inscrição?')).toHaveCount(0);
    await button(page, 'Cancelar inscrição').click();
    await expect(heading(page, 'Cancelar a inscrição?')).toBeVisible();
    await button(page, 'Cancelar inscrição').click();
    await expect(button(page, 'Inscrição cancelada')).toBeVisible();
    await expect(heading(page, 'Cancelar a inscrição?')).toHaveCount(0);
    await expect(text(page, '0 de 10 inscritos')).toBeVisible();
    await button(page, 'Inscrever-me').click();
    await expect(heading(page, 'Estás inscrito')).toBeVisible();
  });

  test('se a última vaga desaparecer entretanto, explica', async ({ as, api, newCampaign }) => {
    const campaign = await newCampaign({ vacancies: 1 });
    const page = await as('novo', `/campaign/${campaign.id}`);
    await expect(button(page, 'Inscrever-me')).toBeVisible();
    expect((await api('resultado', 'POST', `/campaigns/${campaign.id}/registrations`)).status).toBe(201);
    await button(page, 'Inscrever-me').click();
    await expect(page.getByText(/lotada|sem vagas|não tem vagas|já não há vagas/i).filter({ visible: true }).last()).toBeVisible();
    await expect(button(page, 'Inscrever-me')).toHaveCount(0);
  });

  test('sem rede, diz que não há ligação e não finge que ficou feito', async ({ as }) => {
    const page = await as('novo', `/campaign/${campaignId('leca')}`);
    await expect(button(page, 'Inscrever-me')).toBeVisible();
    await cutApi(page, /registrations/);
    await button(page, 'Inscrever-me').click();
    await expect(text(page, 'Não foi possível inscrever-te. Verifica a ligação.')).toBeVisible();
    await expect(button(page, 'Tentar outra vez')).toBeVisible();
    await expect(heading(page, 'Estás inscrito')).toHaveCount(0);
  });

  test('com menos de 16 anos, percebe porque não pode', async ({ as, api }) => {
    const page = await as('menor', `/campaign/${campaignId('leca')}`);
    await expect(text(page, 'Precisas de ter pelo menos 16 anos para te inscreveres.')).toBeVisible();
    await expect(button(page, 'Inscrever-me')).toHaveCount(0);
    // A API recusa pelo mesmo motivo, mesmo sem passar pela app.
    const refused = await api('menor', 'POST', `/campaigns/${campaignId('leca')}/registrations`);
    expect(refused.status).toBe(403);
    expect(JSON.stringify(refused.body)).toContain('Precisas de ter pelo menos 16 anos para te inscreveres.');
  });

  test('sem data de nascimento, leva a completar o perfil', async ({ as }) => {
    const page = await as('semdata');
    await openSheet(page, 'Praia de Leça da Palmeira', LECA);
    await button(page, 'Completar perfil').click();
    await expect(heading(page, 'Editar perfil')).toBeVisible();
  });

  test('se a inscrição falhar depois de criar a conta, a página explica', async ({ as }) => {
    const page = await as('novo', `/campaign/${campaignId('leca')}?failed=1`);
    await expect(text(page, 'Não foi possível inscrever-te. A tua conta já está criada.')).toBeVisible();
    await expect(button(page, 'Tentar outra vez')).toBeVisible();
  });
});

test.describe('Página da limpeza', () => {
  test('mostra os dados, sem opções de quem organiza', async ({ as }) => {
    const page = await as('voluntario', `/campaign/${campaignId('gaia')}`);
    await expect(heading(page, 'Gaia pela areia')).toBeVisible();
    await expect(text(page, 'Capela de Lavadores')).toBeVisible();
    await expect(text(page, '09:30 às 13:00')).toBeVisible();
    await expect(text(page, 'Leva luvas, chapéu, água e botas')).toBeVisible();
    await button(page, 'Praias (3)').click();
    await expect(text(page, 'Praia da Madalena')).toBeVisible();
    for (const name of ['Editar limpeza', 'Eliminar limpeza', 'Pessoas', 'Painel do dia']) await expect(button(page, name)).toHaveCount(0);
  });

  test('abre o email de quem organiza', async ({ as }) => {
    const page = await as('voluntario', `/campaign/${campaignId('leca')}`);
    await expect(heading(page, LECA)).toBeVisible();
    await edit(page, new RegExp(`${campaignId('leca')}$`), (body) => (body.organizer.entityEmail = 'grupo@exemplo.pt'));
    await page.reload();
    await expect(button(page, 'Falar com quem organiza')).toContainText('grupo@exemplo.pt');
  });

  test('lotada e por confirmar mostram o estado certo', async ({ as }) => {
    const page = await as('voluntario', `/campaign/${campaignId('carneiro')}`);
    await expect(text(page, 'Esta limpeza está lotada.')).toBeVisible();
    await page.goto(`/campaign/${campaignId('janeiro')}`);
    await expect(button(page, 'O meu QR')).toBeVisible();
    await expect(button(page, 'Cancelar inscrição')).toBeVisible();
  });

  test('cancelada não tem QR nem inscrição', async ({ as }) => {
    const page = await as('cancelada', `/campaign/${campaignId('angeiras')}`);
    await expect(text(page, 'Cancelada')).toBeVisible();
    await expect(button(page, 'O meu QR')).toHaveCount(0);
    await expect(button(page, 'Inscrever-me')).toHaveCount(0);
  });

  test('concluída: recolhas, praia e comentar', async ({ as }) => {
    const page = await as('resultado', `/campaign/${campaignId('dezembro')}`);
    await expect(button(page, 'Ver o que fizemos')).toBeVisible();
    await button(page, 'Recolhas').click();
    await expect(page.getByText(/, 46 kg/)).toBeVisible();
    await expect(button(page, 'Eliminar peso')).toHaveCount(0);
    await button(page, 'Praia').click();
    await expect(text(page, 'Praia de Matosinhos')).toBeVisible();
    await button(page, 'Comentários').click();
    await expect(button(page, 'Publicar')).toBeDisabled();
    const comment = `Correu muito bem ${Date.now()}`;
    await field(page, 'Escrever comentário').fill(comment);
    await button(page, 'Publicar').click();
    await expect(text(page, comment)).toBeVisible();
    await expect(field(page, 'Escrever comentário')).toHaveValue('');
    await expect(text(page, 'Diogo Ramos (tu)')).toBeVisible();
  });

  test('concluída, já não se cancela a inscrição', async ({ as, api }) => {
    const path = `/campaigns/${campaignId('dezembro')}`;
    const page = await as('resultado', path.replace('campaigns', 'campaign'));
    await expect(button(page, 'Ver o que fizemos')).toBeVisible();
    await expect(button(page, 'Cancelar inscrição')).toHaveCount(0);
    const { body } = await api('resultado', 'GET', path);
    const refused = await api('resultado', 'PATCH', `${path}/registrations/${body.viewerRegistration.id}`, { status: 2 });
    expect(refused.status).toBe(409);
    expect(refused.body.errors.code).toEqual(['campaign_completed']);
  });

  test('quem não participou não pode comentar', async ({ as }) => {
    const page = await as('novo', `/campaign/${campaignId('dezembro')}`);
    await expect(heading(page, 'Limpeza de dezembro em Matosinhos')).toBeVisible();
    await expect(field(page, 'Escrever comentário')).toHaveCount(0);
  });

  test('sem ligação, deixa tentar outra vez', async ({ as }) => {
    const page = await as('novo');
    const restore = await cutApi(page, /^\/campaigns\/f1/);
    await page.goto(`/campaign/${campaignId('leca')}`);
    await expect(text(page, 'Sem ligação')).toBeVisible();
    await restore();
    await button(page, 'Tentar outra vez').click();
    await expect(heading(page, LECA)).toBeVisible();
  });

  test('uma limpeza eliminada explica que já não existe', async ({ as }) => {
    const page = await as('novo', '/campaign/f1000000-0004-4000-8000-000000009999');
    await expect(text(page, 'Algo correu mal')).toBeVisible();
    await expect(text(page, 'Já não encontrámos o que procuras. Pode ter sido eliminado.')).toBeVisible();
  });
});

test('um erro do servidor ao inscrever deixa tentar outra vez', async ({ as }) => {
  const page = await as('novo');
  await mock(page, /registrations$/, 500, { message: 'Não foi possível concluir a inscrição.' }, 'POST');
  await openSheet(page, 'Praia de Leça da Palmeira', LECA);
  await button(page, 'Inscrever-me').click();
  await expect(text(page, 'Não foi possível concluir a inscrição.')).toBeVisible();
  await expect(button(page, 'Tentar outra vez')).toBeVisible();
});
