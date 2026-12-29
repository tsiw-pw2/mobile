import fs from 'node:fs';
import { test as base, expect, type Page } from '@playwright/test';
import { API_URL, TOKENS, type Account } from './env';

export { expect };

const tokens = (): Record<Account, string> => JSON.parse(fs.readFileSync(TOKENS, 'utf8'));

// `as('voluntario')` abre a app já com sessão; `api` faz pedidos diretos, para preparar ou confirmar dados.
export const test = base.extend<{ as: (account: Account, path?: string) => Promise<Page>; api: (account: Account | null, method: string, path: string, body?: unknown) => Promise<{ status: number; body: any }> }>({
  // Um pedido ainda a meio quando o teste acaba não o faz falhar.
  page: async ({ page }, provide) => {
    await provide(page);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  },
  as: async ({ page }, provide) => {
    await provide(async (account, path = '/') => {
      // Só na primeira página: depois de terminar a sessão, recarregar não a repõe.
      await page.addInitScript((token) => {
        if (sessionStorage.getItem('e2e')) return;
        sessionStorage.setItem('e2e', '1');
        localStorage.setItem('mariva.accessToken', token);
      }, tokens()[account]);
      await page.goto(path);
      return page;
    });
  },
  // eslint-disable-next-line no-empty-pattern
  api: async ({}, provide) => {
    await provide(async (account, method, path, body) => {
      const res = await fetch(API_URL + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(account ? { Authorization: `Bearer ${tokens()[account]}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: res.status, body: await res.json().catch(() => null) };
    });
  },
});
