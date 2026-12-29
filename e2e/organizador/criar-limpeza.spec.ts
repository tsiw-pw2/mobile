import { addMonths, format, startOfMonth, subDays } from 'date-fns';
import { pt } from 'date-fns/locale';
import type { Page } from '@playwright/test';
import { button, day, expect, field, heading, test, text, unique } from './dados';

// O dia 15 do mês seguinte: existe sempre e nunca é passado.
const DATE = addMonths(startOfMonth(new Date()), 1).setDate(15);
const DAY = format(DATE, 'yyyy-MM-dd');
const DAY_LABEL = new RegExp(`, 15 de ${format(DATE, 'MMMM', { locale: pt })}$`, 'i');

const next = (page: Page) => button(page, 'Continuar').click();

async function pickDay(page: Page) {
  await button(page, 'Mês seguinte').click();
  await button(page, DAY_LABEL).click();
}

// Do passo do dia até ao último.
async function toDetails(page: Page) {
  await pickDay(page);
  await next(page);
  await field(page, 'Ponto de encontro').fill('Junto à Anémona');
  await next(page);
  await expect(heading(page, 'Quantas pessoas?')).toBeVisible();
  await next(page);
  await expect(heading(page, 'Últimos detalhes')).toBeVisible();
}

type Api = (account: 'organizador', method: string, path: string) => Promise<{ body: any }>;
const find = async (api: Api, title: string) => {
  const { body } = await api('organizador', 'GET', `/campaigns?q=${encodeURIComponent(title)}`);
  return (await api('organizador', 'GET', `/campaigns/${body.data[0].id}`)).body;
};

test('cria uma limpeza nos cinco passos e publica-a', async ({ as, api, data }) => {
  const beach = await data.beach();
  const title = unique('Manhã na praia');
  const page = await as('organizador', '/campaigns');
  await button(page, 'Nova limpeza').click();

  await expect(heading(page, 'Em que praia?')).toBeVisible();
  await field(page, 'Procurar').fill(beach.name);
  await button(page, beach.name).click();
  await expect(button(page, `${beach.name}, escolhida`)).toBeVisible();
  await next(page);

  await expect(heading(page, 'Em que dia?')).toBeVisible();
  await pickDay(page);
  await next(page);

  await expect(heading(page, 'A que horas e onde?')).toBeVisible();
  await field(page, 'Início').fill('09:30');
  await field(page, 'Fim').fill('12:00');
  await field(page, 'Ponto de encontro').fill('Junto à Anémona');
  await next(page);

  await button(page, 'Mais vagas').click();
  await expect(text(page, '45')).toBeVisible();
  await next(page);

  // O nome já vem proposto a partir da praia.
  await expect(field(page, 'Nome')).toHaveValue(`Limpeza em ${beach.name.replace('Praia de ', '')}`);
  await field(page, 'Nome').fill(title);
  await field(page, 'Descrição').fill('Vamos do passadiço até à foz.');
  await button(page, 'Botas').click();
  await button(page, 'Chapéu').click();
  await button(page, 'Publicar limpeza').click();
  await expect(button(page, 'Limpeza publicada')).toBeVisible();

  await expect(heading(page, 'Está publicada')).toBeVisible();
  await expect(text(page, '45 vagas').last()).toBeVisible();
  await expect(button(page, 'Partilhar')).toBeVisible();
  await button(page, 'Ver a campanha').click();
  await expect(heading(page, title)).toBeVisible();
  await expect(text(page, 'Organizada por ti')).toBeVisible();

  const body = await find(api, title);
  expect(body).toMatchObject({ title, startDate: DAY, endDate: DAY, vacancies: 45, meetingLocation: 'Junto à Anémona', description: 'Vamos do passadiço até à foz.', editStatus: 'aberta_inscricoes' });
  expect(body.meetingTime).toContain('09:30');
  expect(body.whatToBring.sort()).toEqual(['Botas', 'Luvas', 'Água'].sort());
});

test('depois de publicar, fechar volta ao mapa e a praia já tem limpeza', async ({ as, data }) => {
  const beach = await data.beach();
  const page = await as('organizador', `/campaign/new?beach=${beach.id}`);
  await toDetails(page);
  await button(page, 'Publicar limpeza').click();
  await expect(heading(page, 'Está publicada')).toBeVisible();
  await button(page, 'Fechar').click();
  await expect(button(page, `${beach.name} •`)).toBeVisible();
});

test('sem praia, sem dia, sem local ou com o fim antes do início, não avança e diz porquê', async ({ as, data }) => {
  const beach = await data.beach();
  const page = await as('organizador', '/campaign/new');
  await expect(heading(page, 'Em que praia?')).toBeVisible();
  await next(page);
  await expect(text(page, 'Escolhe pelo menos uma praia.')).toBeVisible();
  await field(page, 'Procurar').fill(beach.name);
  await button(page, beach.name).click();
  await next(page);

  await expect(heading(page, 'Em que dia?')).toBeVisible();
  await next(page);
  await expect(text(page, 'Escolhe o dia.')).toBeVisible();
  await pickDay(page);
  await next(page);

  await expect(heading(page, 'A que horas e onde?')).toBeVisible();
  await next(page);
  await expect(text(page, 'Escreve o ponto de encontro.')).toBeVisible();
  await field(page, 'Ponto de encontro').fill('Farol');
  await field(page, 'Início').fill('14:00');
  await field(page, 'Fim').fill('10:00');
  await next(page);
  await expect(text(page, 'O fim tem de ser depois do início.')).toBeVisible();
  await field(page, 'Fim').fill('16:00');
  await next(page);
  await expect(heading(page, 'Quantas pessoas?')).toBeVisible();
});

test('recuar nos passos não apaga o que se escreveu', async ({ as, data }) => {
  const beach = await data.beach();
  const page = await as('organizador', `/campaign/new?beach=${beach.id}`);
  await toDetails(page);
  await field(page, 'Descrição').fill('Texto que fica.');
  await button(page, 'Voltar').click();
  await expect(heading(page, 'Quantas pessoas?')).toBeVisible();
  await button(page, 'Voltar').click();
  await expect(field(page, 'Ponto de encontro')).toHaveValue('Junto à Anémona');
  await button(page, 'Voltar').click();
  await expect(text(page, DAY_LABEL)).toBeVisible();
  await next(page);
  await expect(heading(page, 'A que horas e onde?')).toBeVisible();
  await next(page);
  await expect(heading(page, 'Quantas pessoas?')).toBeVisible();
  await next(page);
  await expect(field(page, 'Descrição')).toHaveValue('Texto que fica.');
});

test('os dias que já passaram não se escolhem e não se recua antes do mês atual', async ({ as, data }) => {
  const beach = await data.beach();
  const page = await as('organizador', `/campaign/new?beach=${beach.id}`);
  await expect(button(page, 'Mês anterior')).toBeDisabled();
  await button(page, 'Mês seguinte').click();
  await expect(button(page, 'Mês anterior')).toBeEnabled();
  await expect(button(page, DAY_LABEL)).toBeEnabled();
  await button(page, 'Mês anterior').click();
  const yesterday = subDays(new Date(), 1);
  // No dia 1, ontem é do mês anterior e não aparece.
  if (yesterday.getMonth() === new Date().getMonth()) {
    await expect(button(page, new RegExp(`, ${format(yesterday, "d 'de' MMMM", { locale: pt })}$`, 'i'))).toBeDisabled();
  }
});

test('as vagas mudam de cinco em cinco, não descem do mínimo e podem ficar sem limite', async ({ as, api, data }) => {
  const beach = await data.beach();
  const title = unique('Sem limite');
  const page = await as('organizador', `/campaign/new?beach=${beach.id}`);
  await pickDay(page);
  await next(page);
  await field(page, 'Ponto de encontro').fill('Farol');
  await next(page);
  await expect(text(page, '40')).toBeVisible();
  for (let n = 35; n >= 5; n -= 5) {
    await button(page, 'Menos vagas').click();
    await expect(text(page, String(n))).toBeVisible();
  }
  await expect(button(page, 'Menos vagas')).toBeDisabled();
  await button(page, 'Não quero limite').click();
  await expect(button(page, 'Mais vagas')).toBeHidden();
  await button(page, 'Pôr um limite de vagas').click();
  await expect(text(page, '40')).toBeVisible();
  await button(page, 'Não quero limite').click();
  await next(page);
  await field(page, 'Nome').fill(title);
  await button(page, 'Publicar limpeza').click();
  await expect(text(page, 'Sem limite de vagas')).toBeVisible();
  expect((await find(api, title)).vacancies).toBeNull();
});

test('em mais opções, cria uma limpeza planeada de dois dias e duas praias, que não vai para o mapa', async ({ as, api, data }) => {
  const beach = await data.beach();
  const second = await data.beach();
  const title = unique('Planeada');
  const lastDay = DAY.replace(/15$/, '16');
  const page = await as('organizador', `/campaign/new?beach=${beach.id}`);
  await toDetails(page);
  await field(page, 'Nome').fill(title);
  await button(page, 'Mais opções').click();
  // A única praia escolhida não se pode tirar; com duas, já pode.
  await expect(button(page, beach.name)).toBeDisabled();
  await button(page, second.name).click();
  await expect(button(page, beach.name)).toBeEnabled();
  await button(page, 'Planeada').click();
  await field(page, 'Último dia, se durar vários').fill(day(0));
  await button(page, 'Publicar limpeza').click();
  await expect(text(page, 'O último dia não pode ser antes do primeiro.')).toBeVisible();
  await field(page, 'Último dia, se durar vários').fill(lastDay);
  await button(page, 'Publicar limpeza').click();
  await expect(button(page, 'Limpeza criada')).toBeVisible();

  // Planeada não passa pelo ecrã "Está publicada".
  await expect(heading(page, title)).toBeVisible();
  const body = await find(api, title);
  expect(body).toMatchObject({ editStatus: 'planeada', startDate: DAY, endDate: lastDay });
  expect(body.beaches.map((b: { id: string }) => b.id).sort()).toEqual([beach.id, second.id].sort());
  const map = await api(null, 'GET', '/campaigns/public-map');
  expect(map.body.items.some((pin: { campaignId: string }) => pin.campaignId === body.id)).toBe(false);
});

test('ao escolher uma praia, só ficam as do mesmo distrito', async ({ as, data }) => {
  const porto = await data.beach();
  const faro = await data.beach({ district: 'faro', municipality: 'Lagos' });
  const page = await as('organizador', '/campaign/new');
  await field(page, 'Procurar').fill(faro.name);
  await expect(button(page, faro.name)).toBeVisible();
  await field(page, 'Procurar').fill(porto.name);
  await button(page, porto.name).click();
  await field(page, 'Procurar').fill(faro.name);
  await expect(text(page, 'Nenhuma praia encontrada')).toBeVisible();
  await field(page, 'Procurar').fill(porto.name);
  await button(page, `${porto.name}, escolhida`).click();
  await field(page, 'Procurar').fill(faro.name);
  await expect(button(page, faro.name)).toBeVisible();
});

test('se a API falhar ao publicar, a página fica aberta com o erro e deixa tentar outra vez', async ({ as, data }) => {
  const beach = await data.beach();
  const page = await as('organizador', `/campaign/new?beach=${beach.id}`);
  await toDetails(page);
  const create = (url: URL) => url.pathname === '/campaigns';
  await page.route(create, (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
  await button(page, 'Publicar limpeza').click();
  await expect(text(page, 'Não foi possível ligar. Verifica a tua ligação à internet e tenta outra vez.')).toBeVisible();
  await expect(heading(page, 'Últimos detalhes')).toBeVisible();
  await page.unroute(create);
  await button(page, 'Publicar limpeza').click();
  await expect(heading(page, 'Está publicada')).toBeVisible();
});
