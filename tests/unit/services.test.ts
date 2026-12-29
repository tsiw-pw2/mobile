import { ApiError, setToken } from '@/api/client';
import * as services from '@/api/services';
import { campaign, campaignBody, listItem, profile } from './helpers/data';
import { list, startServer } from './helpers/server';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.teste' }));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));

let server: ReturnType<typeof startServer>;
const last = () => server.requests[server.requests.length - 1];
const params = () => Object.fromEntries(new URLSearchParams(last().path.split('?')[1]));
const token = async () => {
  server.respond(() => ({ status: 204 }));
  await services.deleteBeach('b1');
  return last().headers.Authorization;
};

beforeEach(async () => {
  await setToken(null);
  server = startServer();
});

describe('conta', () => {
  it('login: tira espaços do email, não mexe na palavra-passe e abre a sessão', async () => {
    server.respond(() => ({ status: 200, body: { token: 't1' } }));
    await services.login(' ana@demo.pt ', ' com espaços ');
    expect(last()).toMatchObject({ method: 'POST', path: '/sessions', body: { email: 'ana@demo.pt', password: ' com espaços ' } });
    expect(await token()).toBe('Bearer t1');
  });

  it('login sem token na resposta dá erro em português', async () => {
    server.respond(() => ({ status: 200, body: {} }));
    await expect(services.login('ana@demo.pt', 'x')).rejects.toThrow('Não foi possível iniciar sessão. Tenta outra vez.');
  });

  it('criar conta também abre a sessão', async () => {
    server.respond(() => ({ status: 201, body: { id: 'u1', session: { token: 't2' } } }));
    await services.register(' Ana ', ' ana@demo.pt', '12345678', '1998-05-10');
    expect(last().body).toEqual({ name: 'Ana', email: 'ana@demo.pt', password: '12345678', birthDate: '1998-05-10' });
    expect(await token()).toBe('Bearer t2');
  });

  it('sair apaga a sessão, mesmo que a API não responda', async () => {
    await setToken('t1');
    server.respond(() => ({ status: 500 }));
    await expect(services.logout()).rejects.toBeInstanceOf(ApiError);
    expect(await token()).toBeUndefined();
  });

  it('eliminar a conta só apaga a sessão se a palavra-passe estiver certa', async () => {
    await setToken('t1');
    server.respond(() => ({ status: 400, body: { message: 'Invalid current password' } }));
    await expect(services.deleteAccount('errada')).rejects.toThrow('Invalid current password');
    expect(await token()).toBe('Bearer t1');
    server.respond(() => ({ status: 204 }));
    await services.deleteAccount('certa');
    expect(await token()).toBeUndefined();
  });

  it('mudar a palavra-passe passa a usar o token novo', async () => {
    await setToken('t1');
    server.respond(() => ({ status: 200, body: { token: 't2' } }));
    await services.changePassword('antiga', 'nova12345');
    expect(await token()).toBe('Bearer t2');
  });

  it('a fotografia segue como ficheiro', async () => {
    server.respond(() => ({ status: 200, body: profile() }));
    await services.uploadAvatar({ uri: 'file:///foto.jpg', mimeType: 'image/jpeg' });
    expect(last()).toMatchObject({ method: 'PATCH', path: '/users/me/avatar' });
    expect(last().body).toBeInstanceOf(FormData);
  });
});

describe('campanhas', () => {
  it('a lista só envia os filtros escolhidos', async () => {
    server.respond(() => list([listItem()]));
    await services.listCampaigns({ page: 2, scope: 'all', q: '' });
    expect(params()).toEqual({ page: '2', pageSize: '10' });
    await services.listCampaigns({ page: 1, soonestFirst: true });
    expect(params()).toEqual({ page: '1', pageSize: '10', order: 'soonest' });
    await services.listCampaigns({ page: 1, scope: 'participating', district: 'porto', from: '2027-03-20', to: '2027-03-21', status: ['planeada', 'concluida'] });
    expect(params()).toMatchObject({ scope: 'participating', district: 'porto', from: '2027-03-20', to: '2027-03-21' });
    expect(new URLSearchParams(last().path.split('?')[1]).getAll('status')).toEqual(['planeada', 'concluida']);
  });

  it('quem participa não recebe permissões de gestão', async () => {
    server.respond(() => ({ status: 200, body: campaignBody({}, { self: {}, comments: {} }) }));
    expect((await services.getCampaign('c1')).permissions).toEqual({ manage: false, remove: false, registrations: false, comments: true, collections: false, recordWaste: false });
  });

  it('quem organiza recebe as permissões que vêm nos links', async () => {
    const links = { update: {}, delete: {}, registrations: {}, comments: {}, wasteCollections: {}, recordWaste: {} };
    server.respond(() => ({ status: 200, body: campaignBody({}, links) }));
    const details = await services.getCampaign('c1');
    expect(details.permissions).toEqual({ manage: true, remove: true, registrations: true, comments: true, collections: true, recordWaste: true });
    expect(details).not.toHaveProperty('links');
  });

  it('sem links, não há permissões nenhumas', async () => {
    const { links: _links, ...body } = campaignBody();
    server.respond(() => ({ status: 200, body }));
    expect(Object.values((await services.getCampaign('c1')).permissions)).toEqual([false, false, false, false, false, false]);
  });

  it('mudar só o estado envia também os dados obrigatórios atuais', async () => {
    await services.updateCampaign(campaign(), { status: 'concluida' });
    expect(last()).toMatchObject({ method: 'PATCH', path: '/campaigns/c1' });
    expect(last().body).toEqual({
      title: 'Limpeza de março',
      meetingTime: '09:30',
      startDate: '2027-03-20',
      endDate: '2027-03-20',
      status: 'concluida',
      information: 'Traz amigos.',
    });
  });

  it('retirar o limite de vagas envia null, e não um campo em falta', async () => {
    await services.updateCampaign(campaign(), { vacancies: null, endTime: null });
    expect(last().body).toMatchObject({ vacancies: null, endTime: null });
  });

  it('o mapa e a campanha pública abrem sem sessão', async () => {
    await setToken('t1');
    server.respond(() => ({ status: 200, body: { items: [], beaches: [] } }));
    await expect(services.getPublicMap()).resolves.toEqual({ pins: [], beaches: [] });
    expect(last().headers).not.toHaveProperty('Authorization');
  });
});

describe('na praia', () => {
  it('a chegada envia a posição e a precisão', async () => {
    await services.checkIn({ campaignId: 'c1', latitude: 41.177, longitude: -8.692, accuracy: 12 });
    expect(last()).toMatchObject({ method: 'POST', path: '/campaigns/c1/check-ins', body: { latitude: 41.177, longitude: -8.692, accuracy: 12 } });
  });

  it('a presença pode ser marcada, desmarcada e retirada', async () => {
    server.respond(({ body }) => ({ status: 200, body: { id: 'r1', role: 0, status: 1, attendance: (body as { attendance: boolean | null }).attendance } }));
    for (const attendance of [true, false, null]) {
      expect((await services.patchRegistration('c1', 'r1', { attendance })).attendance).toBe(attendance);
      expect(last().body).toEqual({ attendance });
    }
  });

  it('uma inscrição acabada de criar vem sem presença', async () => {
    server.respond(() => ({ status: 201, body: { id: 'r1', role: 0, status: 0, links: {} } }));
    await expect(services.enroll('c1')).resolves.toMatchObject({ id: 'r1', attendance: null });
  });
});

describe('listas completas', () => {
  const beach = (i: number) => ({ id: `b${i}`, name: `Praia ${i}`, municipality: 'Faro', district: 'faro', latitude: '37', longitude: '-8' });

  it('pede todas as páginas de praias', async () => {
    const beaches = Array.from({ length: 230 }, (_, i) => beach(i));
    server.respond(({ path }) => {
      const page = Number(new URLSearchParams(path.split('?')[1]).get('page'));
      return list(beaches.slice((page - 1) * 100, page * 100), { page, pageSize: 100, total: 230 });
    });
    expect((await services.listAllBeaches()).map((b) => b.id)).toEqual(beaches.map((b) => b.id));
    expect(server.requests).toHaveLength(3);
  });

  it('não fica presa se o total vier errado', async () => {
    server.respond(({ path }) => (path.includes('page=1&') ? list([beach(1)], { total: 5 }) : list([], { total: 5 })));
    await expect(services.listAllBeaches()).resolves.toHaveLength(1);
  });

  it('nas limpezas de uma pessoa, só conta as que têm presença', async () => {
    const row = (id: string, attendance: boolean | null) => ({ id: `r${id}`, attendance, campaign: { id, title: id, startDate: '2027-03-20' } });
    server.respond(() => list([row('veio', true), row('faltou', false), row('por-marcar', null)]));
    const { items } = await services.listUserCampaigns('u1', 'attended', 1);
    expect(items.map((c) => c.id)).toEqual(['veio']);
    expect(last().path).toMatch(/^\/users\/u1\/registrations\?/);
  });
});

describe('administração', () => {
  it('bloquear envia o motivo; mudar o papel não mexe no bloqueio', async () => {
    await services.patchUser('u1', { isBlocked: true, blockedReason: 'Spam' });
    expect(last()).toMatchObject({ method: 'PATCH', path: '/users/u1', body: { isBlocked: true, blockedReason: 'Spam' } });
    await services.patchUser('u1', { role: 'organizer' });
    expect(last().body).toEqual({ role: 'organizer' });
  });

  it('quem nunca pediu para organizar não tem pedido', async () => {
    server.respond(() => ({ status: 200, body: { request: null } }));
    await expect(services.getMyOrganizerRequest()).resolves.toBeNull();
  });
});

it('uma resposta com o formato errado dá uma mensagem em português', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  server.respond(() => ({ status: 200, body: { id: 'c1' } }));
  await expect(services.getCampaign('c1')).rejects.toMatchObject({ status: 500, message: 'O servidor devolveu dados inesperados. Tenta outra vez.' });
  warn.mockRestore();
});
