import type { Page } from '@playwright/test';
import { button, campaignId, cutApi, edit, heading, splashGone, text } from '../visitante/helpers';
import { expect, test } from './helpers';

// Folga para quando a máquina está ocupada.
test.describe.configure({ timeout: 60_000 });

const DEZEMBRO = campaignId('dezembro');
const step = (page: Page, n: number, total: number) => page.getByLabel(`Passo ${n} de ${total}`).filter({ visible: true });
const forward = (page: Page) => page.mouse.click(300, 420);
const back = (page: Page) => page.mouse.click(60, 420);

test.describe('Resultado', () => {
  test('mostra os quilos e os tipos de lixo e leva ao postal', async ({ as }) => {
    const page = await as('resultado', `/campaign/${DEZEMBRO}/result`);
    await expect(text(page, '84 kg')).toBeVisible();
    await expect(text(page, 'a menos na Praia de Matosinhos')).toBeVisible();
    await expect(text(page, /^Tu e mais \d+ pessoas$/)).toBeVisible();
    await expect(page.getByLabel(/^Plástico: 46 kg, \d+ unidades$/)).toBeVisible();
    await button(page, 'Partilhar').click();
    await expect(heading(page, 'O teu postal')).toBeVisible();
    await expect(text(page, 'de lixo da Praia de Matosinhos')).toBeVisible();
    // A imagem só se partilha no telemóvel: no browser, explica.
    await button(page, 'Partilhar ou guardar imagem').click();
    await expect(text(page, 'A partilha de imagens só funciona no telemóvel.')).toBeVisible();
  });

  test('sem quilos registados, agradece e explica', async ({ as }) => {
    const page = await as('voluntario', `/campaign/${campaignId('memoria')}/result`);
    await expect(text(page, /^Obrigado, /)).toBeVisible();
    await expect(text(page, 'O organizador ainda está a pesar tudo')).toBeVisible();
    await expect(page.getByText(/^0 kg$/)).toHaveCount(0);
    await button(page, 'Ver o meu impacto').click();
    await expect(heading(page, 'O teu impacto')).toBeVisible();
  });

  test('sem presença confirmada, diz com quem falar', async ({ as }) => {
    const page = await as('falta', `/campaign/${DEZEMBRO}/result`);
    await expect(text(page, 'A tua presença não foi confirmada')).toBeVisible();
    await expect(button(page, 'Ver a retrospetiva')).toHaveCount(0);
    await button(page, 'Voltar ao mapa').click();
    await expect(heading(page, 'Praias')).toBeVisible();
  });
});

test.describe('Retrospetiva da limpeza', () => {
  test('avança e recua com toques e só passa a pergunta depois da resposta', async ({ as }) => {
    const page = await as('resultado', `/campaign/${DEZEMBRO}/result`);
    await button(page, 'Ver a retrospetiva').click();
    await expect(page.getByText(/^Lembras-te /)).toBeVisible();
    await expect(step(page, 1, 9)).toBeVisible();
    await forward(page);
    await expect(text(page, 'pessoas no areal')).toBeVisible();
    await forward(page);
    await expect(text(page, 'quilos de lixo')).toBeVisible();
    await back(page);
    await expect(text(page, 'pessoas no areal')).toBeVisible();
    await forward(page);
    await forward(page);
    await expect(page.getByText(/^É o peso de 56 garrafas/)).toBeVisible();
    await forward(page);
    await expect(text(page, 'O que apareceu mais?')).toBeVisible();
    // Fora das opções, o toque não avança.
    await page.mouse.click(300, 820);
    await expect(step(page, 5, 9)).toBeVisible();
    await button(page, 'Plástico').click();
    await expect(page.getByText(/^Acertaste\. /)).toBeVisible();
    await forward(page);
    await expect(text(page, 'Este é o toldo que fizemos')).toBeVisible();
    await expect(text(page, 'Já faz parte do teu.')).toBeVisible();
    await forward(page);
    await expect(text(page, 'por pessoa, em média')).toBeVisible();
    await expect(text(page, 'E foi a tua')).toBeVisible();
    await forward(page);
    await expect(step(page, 9, 9)).toBeVisible();
    await button(page, 'Ver de novo').click();
    await expect(step(page, 1, 9)).toBeVisible();
    await button(page, 'Fechar').click();
    await expect(heading(page, 'Resultado')).toBeVisible();
  });

  test('uma resposta errada diz "Quase"', async ({ as }) => {
    const page = await as('resultado', `/campaign/${DEZEMBRO}/story`);
    await expect(step(page, 1, 9)).toBeVisible();
    await splashGone(page);
    for (let i = 2; i <= 5; i++) {
      await forward(page);
      await expect(step(page, i, 9)).toBeVisible();
    }
    await page.getByRole('button', { name: /^(Vidro|Metal)$/ }).first().click();
    await expect(page.getByText(/^Quase\. /)).toBeVisible();
  });

  test('sem pesos é mais curta e não mostra zeros', async ({ as }) => {
    const page = await as('voluntario', `/campaign/${campaignId('memoria')}/story`);
    await expect(step(page, 1, 2)).toBeVisible();
    await splashGone(page);
    await forward(page);
    await expect(page.getByText(/O peso ainda não foi registado/)).toBeVisible();
    await expect(button(page, 'Voltar às limpezas')).toBeVisible();
  });
});

test.describe('Impacto', () => {
  test('com limpezas, mostra os quilos e leva ao histórico e ao ano', async ({ as, api }) => {
    const { body } = await api('resultado', 'GET', '/users/me/impact');
    const page = await as('resultado', '/impact');
    await expect(heading(page, 'O teu impacto')).toBeVisible();
    await expect(page.getByText(`nas ${body.campaignsCount} limpezas em que estiveste`, { exact: false }).first()).toBeVisible();
    await button(page, `Ver as ${body.campaignsCount} limpezas`).click();
    await expect(heading(page, 'As tuas limpezas')).toBeVisible();
    await expect(page.getByText(new RegExp(`^${body.campaignsCount} limpezas, .* em grupo$`))).toBeVisible();
  });

  test('sem limpezas, explica e leva a procurar', async ({ as }) => {
    const page = await as('recusado', '/impact');
    await expect(text(page, 'O teu toldo cresce depois da primeira limpeza com presença confirmada.')).toBeVisible();
    await expect(button(page, 'Partilhar')).toHaveCount(0);
    await button(page, 'Procurar limpezas').click();
    await expect(heading(page, 'Praias')).toBeVisible();
  });

  test('uma limpeza sem presença confirmada não conta', async ({ as }) => {
    const page = await as('falta', '/impact');
    await expect(text(page, '0 kg')).toBeVisible();
    await expect(text(page, 'O teu toldo cresce depois da primeira limpeza com presença confirmada.')).toBeVisible();
  });

  test('sem ligação, deixa tentar outra vez', async ({ as }) => {
    const page = await as('resultado');
    const restore = await cutApi(page, /me\/impact/);
    await page.goto('/impact');
    await expect(text(page, 'Sem ligação')).toBeVisible();
    await restore();
    await button(page, 'Tentar outra vez').click();
    await expect(button(page, 'Partilhar')).toBeVisible();
  });

  test('ao perder a rede, diz de quando são os dados', async ({ as, context }) => {
    const page = await as('resultado', '/impact');
    await expect(button(page, 'Partilhar')).toBeVisible();
    await context.setOffline(true);
    await expect(text(page, 'Dados de hoje')).toBeVisible();
  });
});

test.describe('As tuas limpezas', () => {
  test('mostra as próximas e as passadas com o estado de cada uma', async ({ as }) => {
    const page = await as('voluntario', '/profile/cleanups');
    const ticket = (name: RegExp) => page.getByRole('button', { name }).first();
    await expect(ticket(/^Limpeza de janeiro em Matosinhos, .*Inscrição/)).toBeVisible();
    await expect(ticket(/^Limpeza de inverno na Azurara, .*Presença por confirmar$/)).toBeVisible();
    await ticket(/^Tarde na Praia da Memória, .*Presença confirmada$/).click();
    await expect(heading(page, 'Resultado')).toBeVisible();
  });

  test('uma falta aparece como "Faltaste"', async ({ as }) => {
    const page = await as('voluntario', '/profile/cleanups');
    await expect(page.getByText('As tuas limpezas')).toBeVisible();
    await page.mouse.move(190, 600);
    await expect(async () => {
      await page.mouse.wheel(0, 700);
      await expect(page.getByRole('button', { name: /Faltaste$/ }).first()).toBeAttached({ timeout: 500 });
    }).toPass();
  });

  test('abre a retrospetiva da última limpeza', async ({ as }) => {
    const page = await as('resultado', '/profile/cleanups');
    await expect(text(page, 'A tua limpeza já tem história')).toBeVisible();
    await button(page, 'Ver a retrospetiva').click();
    await expect(page.getByText(/^Lembras-te /)).toBeVisible();
  });

  test('vazio, leva a procurar limpezas', async ({ as }) => {
    const page = await as('recusado', '/profile/cleanups');
    await expect(text(page, 'Ainda não tens limpezas')).toBeVisible();
    await button(page, 'Procurar limpezas').click();
    await expect(heading(page, 'Praias')).toBeVisible();
  });
});

test.describe('O teu ano', () => {
  test('abre pelas tuas limpezas e percorre os ecrãs até ao fim', async ({ as }) => {
    const page = await as('resultado', '/profile/cleanups');
    await button(page, /^Ver o teu \d{4} na praia$/).click();
    await expect(text(page, 'na praia')).toBeVisible();
    for (const [i, line] of [[2, 'Estiveste em'], [3, 'Com os teus grupos, tiraste da areia'], [4, /^Este é o teu toldo de \d{4}$/]] as const) {
      await forward(page);
      await expect(step(page, i, 5)).toBeVisible();
      await expect(text(page, line)).toBeVisible();
    }
    await forward(page);
    await expect(button(page, 'Partilhar')).toBeVisible();
    await button(page, 'Ver de novo').click();
    await expect(step(page, 1, 5)).toBeVisible();
    for (let i = 2; i <= 5; i++) {
      await forward(page);
      await expect(step(page, i, 5)).toBeVisible();
    }
    await button(page, 'Voltar às limpezas').click();
    await expect(heading(page, 'As tuas limpezas')).toBeVisible();
  });

  test('sem presenças, diz o que falta', async ({ as }) => {
    const page = await as('recusado', '/year?year=2026');
    await expect(text(page, 'Ainda não há 2026 para contar')).toBeVisible();
    await button(page, 'Fechar').click();
    await expect(heading(page, 'Praias')).toBeVisible();
  });
});

test('no dia, com a presença confirmada, o mapa mostra os quilos a subir', async ({ as, page }) => {
  await edit(page, new RegExp(`${campaignId('azurara')}$`), (body) => (body.viewerRegistration.attendance = true));
  await as('voluntario');
  await expect(text(page, /^Já recolhemos /)).toBeVisible();
  await button(page, 'Ver a campanha').click();
  await expect(heading(page, 'Limpeza de inverno na Azurara')).toBeVisible();
  await expect(button(page, 'Cancelar inscrição')).toHaveCount(0);
});
