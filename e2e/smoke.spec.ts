import { expect, test } from './fixtures';

test('abre no mapa sem sessão', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Praias' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
});

for (const [account, title] of [['voluntario', 'Limpezas'], ['organizador', 'Limpezas'], ['admin', 'Limpezas']] as const) {
  test(`${account} abre o separador Limpezas`, async ({ as }) => {
    const page = await as(account, '/campaigns');
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Filtros' })).toBeVisible();
  });
}
