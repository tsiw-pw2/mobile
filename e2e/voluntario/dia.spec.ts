import type { Page } from '@playwright/test';
import QRCode from 'qrcode';
import { button, campaignId, chooseBeach, cutApi, edit, heading, openSheet, text } from '../visitante/helpers';
import { daysFromNow, expect, test } from './helpers';

// Folga para quando a máquina está ocupada.
test.describe.configure({ timeout: 60_000 });

const qrOnScreen = (page: Page) => page.getByLabel('Código QR de presença').filter({ visible: true }).last();
const ticketPath = (id: string) => `/presence?campaign=${id}&mode=show`;

// O desenho que o QR tem de ter para o leitor reconhecer esta inscrição.
function qrPath(payload: object): string {
  const { modules } = QRCode.create(`mariva:presenca:${JSON.stringify({ v: 1, ...payload })}`, { errorCorrectionLevel: 'M' });
  let path = '';
  for (let y = 0; y < modules.size; y++) for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) path += `M${x + 4} ${y + 4}h1v1h-1z`;
  return path;
}

test.describe('Cartão do dia no mapa', () => {
  test('hoje mostra logo o QR, que se pode esconder', async ({ as }) => {
    const page = await as('voluntario');
    await expect(text(page, /^É hoje, /)).toBeVisible();
    await expect(qrOnScreen(page)).toBeVisible();
    await expect(text(page, 'Funciona sem internet')).toBeVisible();
    await button(page, 'Esconder o meu QR').click();
    await expect(qrOnScreen(page)).toHaveCount(0);
    await button(page, 'Mostrar o meu QR').click();
    await expect(qrOnScreen(page)).toBeVisible();
  });

  test('na véspera mostra a limpeza de amanhã e abre o QR', async ({ as }) => {
    const page = await as('amanha');
    await expect(text(page, 'É amanhã às 09:30')).toBeVisible();
    await expect(page.getByText(/Homem do Leme, Junto à estátua/)).toBeVisible();
    await button(page, 'O meu QR').click();
    await expect(heading(page, 'Estás inscrito')).toBeVisible();
  });

  test('sem hora marcada, diz só "É amanhã"', async ({ as, page }) => {
    // A API exige hora em todas as limpezas novas; as mais antigas podem não a ter.
    await edit(page, new RegExp(`${campaignId('homemDoLeme')}$`), (body) => (body.meetingTime = null));
    await as('amanha');
    await expect(text(page, 'É amanhã')).toBeVisible();
    await expect(page.getByText(/É amanhã às/)).toHaveCount(0);
  });

  test('se a hora deixar de estar marcada, avisa que está por definir', async ({ as }) => {
    const page = await as('amanha');
    await expect(text(page, 'É amanhã às 09:30')).toBeVisible();
    await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((key) => key.startsWith('conhecidas:')))).toBe(true);
    await edit(page, new RegExp(`${campaignId('homemDoLeme')}$`), (body) => (body.meetingTime = null));
    await page.evaluate(() => localStorage.removeItem('mariva.snapshot'));
    await page.reload();
    await expect(text(page, 'A hora mudou')).toBeVisible();
    await expect(text(page, 'A hora está por definir')).toBeVisible();
  });

  test('com o resultado pronto, leva a ver o que fizemos', async ({ as }) => {
    const page = await as('resultado');
    await expect(text(page, 'Recolhemos 84 kg')).toBeVisible();
    await button(page, 'Ver o que fizemos').click();
    await expect(heading(page, 'Resultado')).toBeVisible();
  });

  test('fechar o aviso do resultado não o volta a mostrar', async ({ as }) => {
    const page = await as('resultado');
    await expect(text(page, 'Recolhemos 84 kg')).toBeVisible();
    await button(page, 'Fechar aviso').click();
    await expect(text(page, 'Recolhemos 84 kg')).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('tablist')).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expect(text(page, 'Recolhemos 84 kg')).toHaveCount(0);
  });

  test('sem presença confirmada, pergunta se esteve lá', async ({ as }) => {
    const page = await as('falta');
    await expect(text(page, 'Estiveste lá?')).toBeVisible();
    await button(page, 'Saber mais').click();
    await expect(text(page, 'Fala com quem organizou')).toBeVisible();
  });

  test('uma limpeza cancelada avisa e sugere outras', async ({ as }) => {
    const page = await as('cancelada');
    await expect(text(page, 'Foi cancelada')).toBeVisible();
    await button(page, 'Ver outras limpezas').click();
    await expect(heading(page, 'Limpezas')).toBeVisible();
    await button(page, 'Ver no mapa').click();
    await expect(heading(page, 'Praias')).toBeVisible();
    await expect(text(page, 'Foi cancelada')).toHaveCount(0);
  });

  test('sem inscrições não há cartão', async ({ as }) => {
    const page = await as('recusado');
    await expect(page.getByRole('tablist')).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(/^É hoje|^É amanhã|^Recolhemos|^Foi cancelada|^Estiveste lá/)).toHaveCount(0);
  });

  test('com o aviso ligado, mostra limpezas novas nas praias onde já esteve', async ({ as }) => {
    const page = await as('pedido', '/profile/reminders');
    await page.getByRole('switch', { name: 'Novas limpezas' }).click();
    await page.goto('/');
    await expect(text(page, /^Nova limpeza em /)).toBeVisible();
    await button(page, 'Ver a limpeza').click();
    await expect(button(page, /\. Ver a limpeza$/)).toBeVisible();
    await expect(text(page, /^Nova limpeza em /)).toHaveCount(0);
  });

  test('avisa quando o local, a hora ou o dia mudam e quando é cancelada', async ({ newAccount, newCampaign }) => {
    const [person, campaign] = [await newAccount('Lia Mudança'), await newCampaign()];
    expect((await person.api('POST', `/campaigns/${campaign.id}/registrations`)).status).toBe(201);
    const page = await person.open();
    // Só depois de conhecer a limpeza é que a app repara no que muda.
    await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((key) => key.startsWith('conhecidas:')))).toBe(true);

    // Os dados com menos de um minuto não se pedem outra vez: sem a cópia local, é como abrir a app mais tarde.
    const reopen = async () => {
      await page.evaluate(() => localStorage.removeItem('mariva.snapshot'));
      await page.reload();
    };

    await campaign.change({ meetingLocation: 'Casa dos barcos' });
    await reopen();
    await expect(text(page, 'O local mudou')).toBeVisible();
    await expect(text(page, 'Agora é em Casa dos barcos')).toBeVisible();
    await button(page, 'Fechar aviso').click();
    await expect(text(page, 'O local mudou')).toHaveCount(0);

    await campaign.change({ meetingTime: '11:15' });
    await reopen();
    await expect(text(page, 'A hora mudou')).toBeVisible();
    await expect(text(page, 'Agora é às 11:15')).toBeVisible();
    await button(page, 'Fechar aviso').click();

    await campaign.change({ startDate: daysFromNow(41), endDate: daysFromNow(41) });
    await reopen();
    await expect(text(page, 'O dia mudou')).toBeVisible();
    await button(page, 'Fechar aviso').click();

    await campaign.change({ status: 'cancelada' });
    await reopen();
    await expect(text(page, 'Foi cancelada')).toBeVisible();
  });

  test('uma praia onde está inscrita aparece como "Inscrito"', async ({ as }) => {
    const page = await as('amanha');
    await chooseBeach(page, 'Praia do Homem do Leme');
    await expect(text(page, 'Inscrito')).toBeVisible();
    await openSheet(page, 'Praia do Homem do Leme', 'Manhã no Homem do Leme');
    await expect(button(page, 'O meu QR')).toBeVisible();
    await button(page, 'Ver mais').click();
    await button(page, 'Página da campanha').click();
    await expect(button(page, 'Cancelar inscrição')).toBeVisible();
  });
});

test.describe('Bilhete', () => {
  test('o QR tem os dados desta inscrição', async ({ as, api }) => {
    const { body } = await api('amanha', 'GET', `/campaigns/${campaignId('homemDoLeme')}`);
    const page = await as('amanha', ticketPath(campaignId('homemDoLeme')));
    await expect(heading(page, 'Estás inscrito')).toBeVisible();
    await expect(text(page, 'Mostra este código à chegada')).toBeVisible();
    const drawn = await qrOnScreen(page).locator('path').getAttribute('d');
    expect(drawn).toBe(qrPath({ c: body.id, r: body.viewerRegistration.id, n: 'Marta Lopes', t: body.title }));
    // Só no próprio dia se pode confirmar a chegada.
    await expect(button(page, 'Já estou na praia')).toHaveCount(0);
  });

  test('por confirmar, explica que falta a resposta de quem organiza', async ({ as }) => {
    const page = await as('voluntario', ticketPath(campaignId('janeiro')));
    await expect(text(page, 'Quem organiza ainda vai confirmar a tua inscrição')).toBeVisible();
    await expect(button(page, 'Já estou na praia')).toHaveCount(0);
  });

  test('com várias inscrições, troca de bilhete', async ({ as }) => {
    const page = await as('voluntario', '/presence?mode=show');
    // Abre na de hoje.
    await expect(button(page, 'Já estou na praia')).toBeVisible();
    await button(page, 'Limpeza de janeiro em Matosinhos').click();
    await expect(text(page, 'Quem organiza ainda vai confirmar a tua inscrição')).toBeVisible();
    await expect(button(page, 'Já estou na praia')).toHaveCount(0);
  });

  test('"Guardar no calendário" abre o evento da limpeza', async ({ as, api, context }) => {
    const { body } = await api(null, 'GET', `/campaigns/public/${campaignId('homemDoLeme')}`);
    expect(body.title).toBe('Manhã no Homem do Leme');
    const page = await as('amanha', ticketPath(campaignId('homemDoLeme')));
    const request = context.waitForEvent('request', (r) => r.url().endsWith('/calendar.ics'));
    await button(page, 'Guardar no calendário').click();
    expect((await request).url()).toContain(campaignId('homemDoLeme'));
  });

  test('sem inscrições, leva a procurar limpezas', async ({ as }) => {
    const page = await as('recusado', '/presence?mode=show');
    await expect(text(page, 'Ainda não tens bilhetes')).toBeVisible();
    await button(page, 'Procurar limpezas').click();
    await expect(heading(page, 'Praias')).toBeVisible();
  });

  test('uma inscrição cancelada noutro lado deixa de ter bilhete', async ({ as }) => {
    const page = await as('amanha');
    await expect(text(page, 'É amanhã às 09:30')).toBeVisible();
    await edit(page, new RegExp(`${campaignId('homemDoLeme')}$`), (body) => (body.viewerRegistration.status = 2));
    await page.goto(ticketPath(campaignId('homemDoLeme')));
    await expect(text(page, 'Já não tens inscrição')).toBeVisible();
  });

  test('o QR continua disponível sem rede, mesmo a abrir a app de novo', async ({ as }) => {
    const page = await as('amanha', ticketPath(campaignId('homemDoLeme')));
    await expect(qrOnScreen(page)).toBeVisible();
    // A cópia local é gravada até um segundo depois de os dados chegarem.
    await expect
      .poll(() =>
        page.evaluate((id) => {
          const { queries = [] } = JSON.parse(localStorage.getItem('mariva.snapshot') ?? '{}') as { queries?: { queryKey: unknown[] }[] };
          return queries.some((q) => q.queryKey.at(-1) === id);
        }, campaignId('homemDoLeme')),
      )
      .toBe(true);
    await cutApi(page);
    await page.reload();
    await expect(heading(page, 'Estás inscrito')).toBeVisible();
    await expect(qrOnScreen(page)).toBeVisible();
  });

  test('sem autorização, "Já estou na praia" lembra o QR', async ({ as }) => {
    const page = await as('voluntario', ticketPath(campaignId('azurara')));
    await button(page, 'Já estou na praia').click();
    await expect(heading(page, 'Sem acesso à localização')).toBeVisible();
    await expect(page.getByText(/Podes sempre mostrar o QR a quem organiza/)).toBeVisible();
    await button(page, 'Voltar').click();
    await expect(qrOnScreen(page)).toBeVisible();
  });

  test('"Já estou na praia" recusa ao longe e confirma na praia', async ({ newAccount, newCampaign, context }) => {
    const [person, campaign] = [await newAccount('Gil Chegada'), await newCampaign()];
    await person.api('POST', `/campaigns/${campaign.id}/registrations`);
    // Passa para hoje, desde a meia-noite, para o teste servir a qualquer hora.
    await campaign.change({ startDate: daysFromNow(0), endDate: daysFromNow(0), meetingTime: '00:00', endTime: null, status: 'em_progresso' });
    await context.grantPermissions(['geolocation']);
    // No browser, a app aceita a última posição conhecida para sempre: aqui a posição muda quando o teste a muda.
    await context.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (found) => {
        const [latitude, longitude] = JSON.parse(localStorage.getItem('e2e-position') ?? '[38.72, -9.14]') as [number, number];
        found({ timestamp: Date.now(), coords: { latitude, longitude, accuracy: 10 } } as GeolocationPosition);
      };
    });
    const page = await person.open(ticketPath(campaign.id));
    await button(page, 'Já estou na praia').click();
    await expect(text(page, 'Ainda não estás na praia. Aproxima-te ou mostra o QR.')).toBeVisible();
    await button(page, 'Fechar').click();
    await expect(heading(page, 'Estás inscrito')).toBeVisible();

    await page.evaluate(() => localStorage.setItem('e2e-position', '[37.178, -7.451]'));
    await button(page, 'Já estou na praia').click();
    await expect(heading(page, 'Presença confirmada')).toBeVisible();
    await expect(text(page, 'Presente')).toBeVisible();
    await button(page, 'Continuar').click();
    await expect(text(page, 'A tua presença está confirmada')).toBeVisible();
    await expect(text(page, 'Bom trabalho')).toBeVisible();
  });

  test('quando quem organiza marca a presença, o bilhete muda sozinho', async ({ newAccount, newCampaign }) => {
    const [person, campaign] = [await newAccount('Noa Direto'), await newCampaign()];
    await person.api('POST', `/campaigns/${campaign.id}/registrations`);
    const page = await person.open(ticketPath(campaign.id));
    await expect(heading(page, 'Estás inscrito')).toBeVisible();
    await campaign.mark(person.id, true);
    // A app pergunta à API de 5 em 5 segundos.
    await expect(heading(page, 'Presença confirmada')).toBeVisible({ timeout: 12_000 });
    await expect(qrOnScreen(page)).toHaveCount(0);
  });
});

test('a pergunta dos avisos volta ao mapa com qualquer resposta', async ({ as }) => {
  const page = await as('recusado', '/reminders');
  await expect(text(page, 'Queres um aviso na véspera?')).toBeVisible();
  await button(page, 'Agora não').click();
  await expect(heading(page, 'Praias')).toBeVisible();
  await page.goto('/reminders');
  await button(page, 'Sim, quero avisos').click();
  await expect(heading(page, 'Praias')).toBeVisible();
});

test.describe('Registar resíduos', () => {
  const started = { startDate: daysFromNow(-1), endDate: daysFromNow(1), meetingTime: '00:01', status: 'em_progresso' };

  test('com a inscrição confirmada, pesa e vê o total na limpeza', async ({ as, api, newCampaign }) => {
    const campaign = await newCampaign();
    expect((await api('pedido', 'POST', `/campaigns/${campaign.id}/registrations`)).body.status).toBe(1);
    const page = await as('pedido', `/campaign/${campaign.id}`);
    await expect(heading(page, campaign.title)).toBeVisible();
    await expect(button(page, 'Registar resíduos')).toHaveCount(0);

    await campaign.change(started);
    await page.reload();
    await button(page, 'Registar resíduos').click();
    await button(page, 'Vidro, por pesar').click();
    await page.getByRole('textbox', { name: /^Peso de / }).fill('2,5');
    await page.getByRole('textbox', { name: 'Quantidade' }).fill('8');
    await button(page, 'Terminar').click();
    await expect(button(page, 'Vidro, 2,5 kg')).toBeVisible();
    // Dar a limpeza por terminada continua a ser de quem a organiza.
    await expect(button(page, 'Terminar')).toHaveCount(0);
    await button(page, 'Voltar à limpeza').click();
    await expect(text(page, '1 recolha, 2,5 kg')).toBeVisible();
    await expect(page.getByLabel('Vidro: 2,5 kg, 8 unidades')).toBeVisible();
    await expect(button(page, 'Eliminar peso')).toHaveCount(0);
  });

  test('depois de terminada, já não regista', async ({ as, api, newCampaign }) => {
    const campaign = await newCampaign();
    await api('pedido', 'POST', `/campaigns/${campaign.id}/registrations`);
    await campaign.change(started);
    const page = await as('pedido', `/campaign/${campaign.id}/collect`);
    await expect(button(page, 'Vidro, por pesar')).toBeVisible();
    await campaign.change({ status: 'concluida' });
    await expect(text(page, 'Limpeza terminada')).toBeVisible({ timeout: 15_000 });
    await page.goto(`/campaign/${campaign.id}`);
    await expect(heading(page, campaign.title)).toBeVisible();
    await expect(button(page, 'Registar resíduos')).toHaveCount(0);
  });
});
