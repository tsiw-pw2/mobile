import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { API_URL } from '../env';
import { expect, test as base } from '../fixtures';
import { beachId } from '../visitante/helpers';

export const PASSWORD = 'areal-limpo-1';

type Reply = { status: number; body: any };
export type NewAccount = { id: string; name: string; email: string; open: (path?: string) => Promise<Page>; api: (method: string, path: string, body?: unknown) => Promise<Reply> };
export type NewCampaign = { id: string; title: string; change: (changes: object) => Promise<void>; mark: (userId: string, attendance: boolean) => Promise<void> };

const pad = (n: number) => String(n).padStart(2, '0');
export function daysFromNow(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// `newAccount` cria uma conta só para o teste (a API aceita 10 por execução).
// `newCampaign` cria uma limpeza da conta organizador e apaga-a no fim.
export const test = base.extend<{ newAccount: (name: string) => Promise<NewAccount>; newCampaign: (draft?: object) => Promise<NewCampaign> }>({
  newAccount: async ({ page, api }, provide) => {
    await provide(async (name) => {
      const email = `e2e-${randomUUID().slice(0, 8)}@demo.pt`;
      const created = await api(null, 'POST', '/users', { name, email, password: PASSWORD, birthDate: '1998-05-14' });
      expect(created.status).toBe(201);
      const token: string = created.body.session.token;
      return {
        id: created.body.id,
        name,
        email,
        open: async (path = '/') => {
          await page.addInitScript((value) => {
            if (sessionStorage.getItem('e2e')) return;
            sessionStorage.setItem('e2e', '1');
            localStorage.setItem('mariva.accessToken', value);
          }, token);
          await page.goto(path);
          return page;
        },
        api: async (method, path, body) => {
          const res = await fetch(API_URL + path, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: body === undefined ? undefined : JSON.stringify(body) });
          return { status: res.status, body: await res.json().catch(() => null) };
        },
      };
    });
  },
  newCampaign: async ({ api }, provide) => {
    const created: string[] = [];
    await provide(async (draft = {}) => {
      const title = `Limpeza de teste ${randomUUID().slice(0, 6)}`;
      // Monte Gordo não tem limpezas nos dados de teste: não mexe com os outros testes.
      let body = {
        title, startDate: daysFromNow(40), endDate: daysFromNow(40), meetingTime: '10:00', endTime: null as string | null, status: 'aberta_inscricoes', information: 'Criada por um teste.',
        meetingLocation: 'Farol', whatToBring: ['Luvas'], vacancies: 10, district: 'faro', beachIds: [beachId(18)], ...draft,
      };
      const res = await api('organizador', 'POST', '/campaigns', body);
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      const id: string = res.body.id;
      created.push(id);
      return {
        id,
        title,
        change: async (changes) => {
          body = { ...body, ...changes };
          const { district: _d, beachIds: _b, ...patch } = body;
          const changed = await api('organizador', 'PATCH', `/campaigns/${id}`, patch);
          expect(changed.status, JSON.stringify(changed.body)).toBeLessThan(300);
        },
        mark: async (userId, attendance) => {
          const list = await api('organizador', 'GET', `/campaigns/${id}/registrations?pageSize=50`);
          const row = list.body.data.find((r: any) => (r.userId ?? r.user?.id) === userId);
          const changed = await api('organizador', 'PATCH', `/campaigns/${id}/registrations/${row.id}`, { attendance });
          expect(changed.status, JSON.stringify(changed.body)).toBeLessThan(300);
        },
      };
    });
    for (const id of created) await api('organizador', 'DELETE', `/campaigns/${id}`);
  },
});

export { expect };
