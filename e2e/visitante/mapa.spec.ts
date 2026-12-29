import { expect, test } from '../fixtures';
import { button, chooseBeach, cutApi, drag, edit, field, heading, holdApi, mock, openSheet, settledY, text } from './helpers';

// Folga para quando a máquina está ocupada.
test.describe.configure({ timeout: 60_000 });

const MAP = /public-map/;
const LECA = 'Limpeza em Leça da Palmeira';
const NO_CAMPAIGNS = (body: any) => {
  body.beaches = [...body.beaches, ...body.items.map(({ beachId, beachName, latitude, longitude, municipality, district }: any) => ({ beachId, beachName, latitude, longitude, municipality, district }))];
  body.items = [];
};

test.describe('Mapa sem sessão', () => {
  test('mostra as praias, a pesquisa e "Entrar", sem barra em baixo', async ({ page }) => {
    await page.goto('/');
    await expect(heading(page, 'Praias')).toBeVisible();
    await expect(button(page, 'Entrar')).toBeVisible();
    await expect(field(page, 'Praia ou concelho')).toBeVisible();
    await expect(page.getByRole('tablist')).toHaveCount(0);
    await expect(button(page, 'Nova praia')).toHaveCount(0);
  });

  test('escolher uma praia com limpeza mostra o dia e as vagas', async ({ page }) => {
    await page.goto('/');
    await chooseBeach(page, 'Praia de Leça da Palmeira');
    await expect(button(page, `${LECA}. Ver a limpeza`)).toContainText(/\d+ vagas/);
    await button(page, 'Voltar ao mapa todo').click();
    await expect(button(page, `${LECA}. Ver a limpeza`)).toHaveCount(0);
  });

  test('uma praia sem limpezas diz que não há nada marcado', async ({ page }) => {
    await page.goto('/');
    await chooseBeach(page, 'Praia da Nazaré');
    await expect(text(page, 'Ainda não há limpezas marcadas nesta praia.')).toBeVisible();
    await expect(button(page, 'Como chegar')).toBeVisible();
    await expect(button(page, 'Criar limpeza aqui')).toHaveCount(0);
  });

  test('"Como chegar" abre os mapas na praia certa', async ({ page, context }) => {
    await context.route(/google\.com/, (route) => route.fulfill({ body: 'mapa', contentType: 'text/html' }));
    await page.goto('/');
    await chooseBeach(page, 'Praia da Nazaré');
    const popup = context.waitForEvent('page');
    await button(page, 'Como chegar').click();
    expect(decodeURIComponent((await popup).url())).toMatch(/destination=39\.601\d*,-9\.073/);
  });

  test('sem autorização, a localização explica a alternativa', async ({ page }) => {
    await page.goto('/');
    await button(page, 'Ir para a minha localização').click();
    await expect(heading(page, 'Sem acesso à localização')).toBeVisible();
    await expect(page.getByText(/Podes sempre procurar pelo nome da praia/)).toBeVisible();
    await button(page, 'Voltar').click();
    await expect(heading(page, 'Sem acesso à localização')).toHaveCount(0);
    await expect(heading(page, 'Praias')).toBeVisible();
  });

  test('com autorização, a localização não mostra nenhum aviso', async ({ page, context }) => {
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 41.18, longitude: -8.69 });
    await page.goto('/');
    await page.evaluate(() => {
      const original = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
      navigator.geolocation.getCurrentPosition = (ok, ...rest) => original((position) => { document.body.dataset.located = '1'; ok(position); }, ...rest);
    });
    await button(page, 'Ir para a minha localização').click();
    await expect(page.locator('body')).toHaveAttribute('data-located', '1');
    await expect(page.getByText('Não te encontrámos')).toHaveCount(0);
    await expect(page.getByText('Sem acesso à localização')).toHaveCount(0);
  });

  test('avisa quando a localização falha', async ({ page, context }) => {
    await context.grantPermissions(['geolocation']);
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (_ok, fail) => fail?.({ code: 2, message: 'sem sinal', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
    });
    await page.goto('/');
    await button(page, 'Ir para a minha localização').click();
    await expect(text(page, 'Não te encontrámos')).toBeVisible();
  });

  test('mostra que está a procurar enquanto carrega', async ({ page }) => {
    const release = await holdApi(page, MAP);
    await page.goto('/');
    await expect(text(page, 'A procurar limpezas...')).toBeVisible();
    release();
    await expect(text(page, 'A procurar limpezas...')).toHaveCount(0);
  });

  test('sem limpezas marcadas, explica e deixa explorar', async ({ page }) => {
    await edit(page, MAP, NO_CAMPAIGNS);
    await page.goto('/');
    await expect(text(page, 'Ainda não há limpezas marcadas')).toBeVisible();
  });

  test('sem ligação, "Tentar outra vez" recupera o mapa', async ({ page }) => {
    const restore = await cutApi(page);
    await page.goto('/');
    await expect(text(page, 'Sem ligação')).toBeVisible();
    await restore();
    await button(page, 'Tentar outra vez').click();
    await expect(text(page, 'Sem ligação')).toHaveCount(0);
    await chooseBeach(page, 'Praia de Leça da Palmeira');
    await expect(button(page, `${LECA}. Ver a limpeza`)).toBeVisible();
  });

  test('um erro do servidor não se confunde com falta de rede', async ({ page }) => {
    await mock(page, MAP, 500, { message: 'Erro interno do servidor.' });
    await page.goto('/');
    await expect(text(page, 'Algo correu mal')).toBeVisible();
    await expect(text(page, 'Sem ligação')).toHaveCount(0);
  });
});

test.describe('Lista de limpezas sem sessão', () => {
  test('alterna entre o mapa e a lista', async ({ page }) => {
    await page.goto('/');
    await button(page, 'Ver em lista').click();
    await expect(heading(page, 'Limpezas')).toBeVisible();
    await expect(button(page, LECA)).toBeVisible();
    await button(page, 'Ver no mapa').click();
    await expect(heading(page, 'Praias')).toBeVisible();
  });

  test('uma limpeza em várias praias aparece só uma vez', async ({ page }) => {
    await page.goto('/?view=list');
    await expect(page.getByRole('button', { name: 'Gaia pela areia', exact: true })).toHaveCount(1);
  });

  test('tocar numa limpeza abre a folha no mapa', async ({ page }) => {
    await page.goto('/?view=list');
    await button(page, LECA).click();
    await expect(heading(page, 'Praias')).toBeVisible();
    await expect(heading(page, LECA)).toBeVisible();
  });

  test('vazia, diz que ainda não há limpezas', async ({ page }) => {
    await edit(page, MAP, NO_CAMPAIGNS);
    await page.goto('/?view=list');
    await expect(text(page, 'Ainda não há limpezas marcadas')).toBeVisible();
  });

  test('sem ligação, deixa tentar outra vez', async ({ page }) => {
    const restore = await cutApi(page);
    await page.goto('/?view=list');
    await expect(text(page, 'Sem ligação')).toBeVisible();
    await restore();
    await button(page, 'Tentar outra vez').click();
    await expect(button(page, LECA)).toBeVisible();
  });
});

test.describe('Procurar praia', () => {
  test('encontra pelo concelho, sem ligar a acentos nem a maiúsculas', async ({ page }) => {
    await page.goto('/');
    await field(page, 'Praia ou concelho').click();
    await field(page, 'Praia ou concelho').fill('VILA NOVA DE GAIA');
    await expect(button(page, 'Praia de Miramar')).toBeVisible();
    await expect(button(page, 'Praia da Nazaré')).toHaveCount(0);
    await field(page, 'Praia ou concelho').fill('nazare');
    await expect(button(page, 'Praia da Nazaré')).toContainText('Sem limpezas');
  });

  test('sem resultados, explica e deixa limpar a pesquisa', async ({ page }) => {
    await page.goto('/');
    await field(page, 'Praia ou concelho').click();
    await field(page, 'Praia ou concelho').fill('Tróia do Norte');
    await expect(text(page, 'Nenhuma praia encontrada')).toBeVisible();
    await button(page, 'Limpar pesquisa').click();
    await expect(field(page, 'Praia ou concelho')).toHaveValue('');
    await expect(text(page, 'Nenhuma praia encontrada')).toHaveCount(0);
  });

  test('"Fechar pesquisa" volta ao mapa', async ({ page }) => {
    await page.goto('/');
    await field(page, 'Praia ou concelho').click();
    await expect(heading(page, 'Procurar praia')).toBeVisible();
    await button(page, 'Fechar pesquisa').click();
    await expect(heading(page, 'Praias')).toBeVisible();
  });
});

test.describe('Folha da limpeza', () => {
  const BEACH = 'Praia de Leça da Palmeira';

  test('a meio mostra o essencial e aberta mostra tudo', async ({ page }) => {
    await page.goto('/');
    await openSheet(page, BEACH, LECA);
    await expect(heading(page, LECA)).toBeVisible();
    await expect(page.getByText(/^\d+ de 25 inscritos$/)).toBeVisible();
    await expect(text(page, 'Farol da Boa Nova')).toBeVisible();
    await expect(text(page, 'Sobre a campanha')).toHaveCount(0);
    await button(page, 'Ver mais').click();
    await expect(text(page, 'Sobre a campanha')).toBeVisible();
    await expect(text(page, 'Leva luvas, chapéu, água e protetor solar')).toBeVisible();
    // A página completa é para quem está inscrito.
    await expect(button(page, 'Página da campanha')).toHaveCount(0);
    await button(page, 'Ver menos').click();
    await expect(text(page, 'Sobre a campanha')).toHaveCount(0);
    await button(page, 'Ver mais').click();
    await button(page, 'Fechar').click();
    await expect(heading(page, LECA)).toHaveCount(0);
  });

  test('arrastar para cima abre e para baixo volta a meio e fecha', async ({ page }) => {
    await page.goto('/');
    await openSheet(page, BEACH, LECA);
    await drag(page, await settledY(heading(page, LECA)), -200);
    await expect(button(page, 'Ver menos')).toBeVisible();
    await drag(page, await settledY(heading(page, LECA)), 150);
    await expect(button(page, 'Ver mais')).toBeVisible();
    await drag(page, await settledY(heading(page, LECA)), 200);
    await expect(heading(page, LECA)).toHaveCount(0);
  });

  test('um arrasto pequeno deixa a folha no sítio', async ({ page }) => {
    await page.goto('/');
    await openSheet(page, BEACH, LECA);
    const before = await settledY(heading(page, LECA));
    await drag(page, before, 40);
    expect(Math.abs((await settledY(heading(page, LECA))) - before)).toBeLessThan(3);
    await expect(button(page, 'Ver mais')).toBeVisible();
  });

  test('aberta, um arrasto longo fecha de uma vez', async ({ page }) => {
    await page.goto('/');
    await openSheet(page, BEACH, LECA);
    await button(page, 'Ver mais').click();
    await expect(button(page, 'Ver menos')).toBeVisible();
    await drag(page, await settledY(heading(page, LECA)), 620);
    await expect(heading(page, LECA)).toHaveCount(0);
  });

  test('puxar para cima enquanto carrega abre a folha, mesmo que os dados cheguem a meio', async ({ page }) => {
    const release = await holdApi(page, /campaigns\/public\//);
    await page.goto('/');
    await openSheet(page, BEACH, LECA);
    await settledY(button(page, 'Ver mais'));
    await expect(heading(page, LECA)).toHaveCount(0);
    await drag(page, 640, -240, async () => {
      release();
      await expect(heading(page, LECA)).toBeVisible();
    });
    await expect(button(page, 'Ver menos')).toBeVisible();
    await expect(text(page, 'Sobre a campanha')).toBeVisible();
  });

  test('puxar para cima com a folha ainda a carregar abre-a', async ({ page }) => {
    const release = await holdApi(page, /campaigns\/public\//);
    await page.goto('/');
    await openSheet(page, BEACH, LECA);
    await settledY(button(page, 'Ver mais'));
    await drag(page, 640, -240);
    await expect(button(page, 'Ver menos')).toBeVisible();
    release();
    await expect(text(page, 'Sobre a campanha')).toBeVisible();
  });

  test('lotada, não deixa inscrever e sugere outras', async ({ page }) => {
    await page.goto('/');
    await openSheet(page, 'Praia do Carneiro', 'Ano novo no Carneiro');
    await expect(text(page, 'Esta limpeza está lotada.')).toBeVisible();
    await expect(button(page, 'Inscrever-me')).toHaveCount(0);
    await button(page, 'Ver outras limpezas').click();
    await expect(heading(page, 'Limpezas')).toBeVisible();
  });

  test('já começada, não aceita inscrições', async ({ page }) => {
    await page.goto('/');
    await openSheet(page, 'Praia de Espinho', 'Limpeza em Espinho');
    await expect(text(page, 'Esta limpeza já começou.')).toBeVisible();
    await expect(button(page, 'Inscrever-me')).toHaveCount(0);
  });

  test('sem ligação, deixa tentar outra vez', async ({ page }) => {
    await page.goto('/');
    const restore = await cutApi(page, /campaigns\/public\//);
    await openSheet(page, BEACH, LECA);
    await expect(text(page, 'Sem ligação')).toBeVisible();
    await restore();
    await button(page, 'Tentar outra vez').click();
    await expect(heading(page, LECA)).toBeVisible();
  });

  test('mostra as outras limpezas da mesma praia', async ({ page }) => {
    await page.goto('/');
    await openSheet(page, 'Praia de Matosinhos', 'Limpeza de janeiro em Matosinhos');
    await button(page, 'Ver mais').click();
    await button(page, 'Matosinhos ao fim da tarde').click();
    await expect(heading(page, 'Matosinhos ao fim da tarde')).toBeVisible();
  });
});
