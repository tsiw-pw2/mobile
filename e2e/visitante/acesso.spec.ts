import { expect, test } from '../fixtures';
import { button, campaignId, heading, mock, splashGone, text } from './helpers';

// Folga para quando a máquina está ocupada.
test.describe.configure({ timeout: 60_000 });

test('uma ligação errada explica e volta ao mapa', async ({ page }) => {
  await page.goto('/pagina-que-nao-existe');
  await expect(heading(page, 'Página não encontrada')).toBeVisible();
  await expect(text(page, 'Esta página não existe')).toBeVisible();
  await button(page, 'Voltar ao mapa').click();
  await expect(heading(page, 'Praias')).toBeVisible();
});

const PAGES = [
  '/campaigns', '/impact', '/profile', '/dashboard', '/people', '/requests', '/numbers', '/presence', '/reminders', '/year?year=2026',
  '/profile/edit', '/profile/password', '/profile/delete', '/profile/cleanups', '/profile/organize', '/campaign/new', '/beach/new',
  `/campaign/${campaignId('dezembro')}`, `/campaign/${campaignId('dezembro')}/result`, `/campaign/${campaignId('dezembro')}/story`, `/campaign/${campaignId('azurara')}/day`,
];

for (const path of PAGES) {
  test(`sem sessão, ${path.replace(/f1[0-9a-f-]+/, '[id]')} leva ao mapa`, async ({ page }) => {
    await page.goto(path);
    await expect(heading(page, 'Praias')).toBeVisible();
    await expect(button(page, 'Entrar')).toBeVisible();
    await expect(page.getByRole('tablist')).toHaveCount(0);
  });
}

test('quando a sessão termina, a app avisa e leva a entrar', async ({ as }) => {
  const page = await as('novo');
  await expect(page.getByRole('tablist')).toBeVisible();
  await splashGone(page);
  await page.waitForLoadState('networkidle');
  await mock(page, /^\/(campaigns\?|users\/me)/, 401, { message: 'Token invalid or expired' });
  await mock(page, /^\/sessions\/current/, 401, { message: 'Unauthorized' }, 'PATCH');
  await page.getByRole('tab', { name: 'Limpezas' }).click();
  await expect(text(page, 'A tua sessão terminou')).toBeVisible();
  await button(page, 'Fechar').click();
  await expect(heading(page, 'Entrar')).toBeVisible();
});
