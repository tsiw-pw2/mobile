import { setToken } from '@/api/client';
import { sendPending, setPendingOwner, submitCollection, type NewCollection } from '@/api/pending';
import { addPending, listPending } from '@/lib/offlineStore';
import { pendingItem } from './helpers/data';
import { offline, startServer } from './helpers/server';
import { emptyDatabase } from './helpers/sqlite';

// Fila de pesos de ponta a ponta: base de dados local, serviços e cliente verdadeiros; só o servidor é a fingir.
jest.mock('@/lib/config', () => ({ API_URL: 'http://api.teste' }));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));
jest.mock('expo-sqlite', () => jest.requireActual('./helpers/sqlite'));

const { id: _id, createdAt: _createdAt, error: _error, ...weight }: NewCollection & Record<'id' | 'createdAt' | 'error', unknown> = pendingItem();

let server: ReturnType<typeof startServer>;
const created = () => ({ status: 201, body: { id: 'k1' } });
const clientIds = () => server.requests.map((r) => (r.body as { clientId: string }).clientId);
const waiting = async (userId = 'u1') => (await listPending(userId)).map((i) => i.id);
const save = async (...ids: string[]) => {
  for (const [i, id] of ids.entries()) await addPending(pendingItem({ id, createdAt: `2027-03-20T10:00:0${i}.000Z` }));
};

beforeEach(async () => {
  await listPending('u1');
  emptyDatabase();
  await setToken('t1');
  setPendingOwner('u1');
  server = startServer(created);
});

describe('registar um peso', () => {
  it('com rede, segue logo e não fica nada guardado', async () => {
    await expect(submitCollection(weight)).resolves.toBe('sent');
    expect(server.requests).toHaveLength(1);
    expect(server.requests[0]).toMatchObject({
      method: 'POST',
      path: '/campaigns/c1/waste-collections',
      body: { beachId: 'b1', wasteId: 'w1', unitQuantity: 1, actualWeightKg: 2.5 },
    });
    expect(await waiting()).toEqual([]);
  });

  it('já está guardado no telemóvel quando o pedido sai', async () => {
    let saved = 0;
    server.respond(async () => {
      saved = (await listPending('u1')).length;
      return created();
    });
    await submitCollection(weight);
    expect(saved).toBe(1);
  });

  it('sem rede, fica guardado e segue uma só vez quando a rede volta', async () => {
    server.respond(offline);
    await expect(submitCollection(weight)).resolves.toBe('pending');
    expect(await listPending('u1')).toEqual([expect.objectContaining({ ...weight, error: null })]);

    server.respond(created);
    await expect(sendPending('u1')).resolves.toBe(1);
    await expect(sendPending('u1')).resolves.toBe(0);
    expect(server.requests).toHaveLength(2);
    expect(await waiting()).toEqual([]);
  });

  it('se a resposta se perder, repete com o mesmo id para o servidor não somar duas vezes', async () => {
    const received = new Set<string>();
    let lost = true;
    server.respond(({ body }) => {
      received.add((body as { clientId: string }).clientId);
      if (!lost) return created();
      lost = false;
      return offline();
    });
    await expect(submitCollection(weight)).resolves.toBe('pending');
    await sendPending('u1');
    expect(server.requests).toHaveLength(2);
    expect(received.size).toBe(1);
  });

  it('dois pesos iguais são dois registos diferentes', async () => {
    await submitCollection(weight);
    await submitCollection(weight);
    expect(new Set(clientIds()).size).toBe(2);
  });

  it.each([429, 500, 503])('com o erro %i, fica à espera', async (status) => {
    server.respond(() => ({ status }));
    await expect(submitCollection(weight)).resolves.toBe('pending');
    expect(await waiting()).toHaveLength(1);
  });

  it.each([400, 403, 404])('com o erro %i, avisa no formulário e não guarda', async (status) => {
    server.respond(() => ({ status, body: { message: 'Invalid request' } }));
    await expect(submitCollection(weight)).rejects.toMatchObject({ status });
    expect(await waiting()).toEqual([]);
  });

  it('com a sessão acabada, o peso não se perde', async () => {
    server.respond(() => ({ status: 401 }));
    await expect(submitCollection(weight)).resolves.toBe('pending');
    expect(await waiting()).toHaveLength(1);
  });
});

describe('enviar os guardados', () => {
  it('segue a ordem em que foram pesados', async () => {
    await save('z', 'a', 'm');
    await expect(sendPending('u1')).resolves.toBe(3);
    expect(clientIds()).toEqual(['z', 'a', 'm']);
  });

  it('se a rede cair a meio, para e guarda os que faltam', async () => {
    await save('p1', 'p2', 'p3');
    server.respond(({ body }) => ((body as { clientId: string }).clientId === 'p1' ? created() : offline()));
    await expect(sendPending('u1')).resolves.toBe(1);
    expect(clientIds()).toEqual(['p1', 'p2']);
    expect(await waiting()).toEqual(['p2', 'p3']);
  });

  it('um peso recusado fica com o motivo e não prende os seguintes', async () => {
    await save('mau', 'bom');
    server.respond(({ body }) => ((body as { clientId: string }).clientId === 'mau' ? { status: 403, body: { message: 'Forbidden' } } : created()));
    await expect(sendPending('u1')).resolves.toBe(1);
    expect(await listPending('u1')).toEqual([expect.objectContaining({ id: 'mau', error: 'Não tens permissão para esta ação.' })]);
  });

  it('um recusado só volta a ser tentado quando a pessoa pede', async () => {
    await addPending(pendingItem({ error: 'Não tens permissão para esta ação.' }));
    await expect(sendPending('u1')).resolves.toBe(0);
    expect(server.requests).toHaveLength(0);
    await expect(sendPending('u1', true)).resolves.toBe(1);
    expect(await waiting()).toEqual([]);
  });

  it('duas chamadas ao mesmo tempo enviam cada peso uma só vez', async () => {
    await save('p1', 'p2');
    await Promise.all([sendPending('u1'), sendPending('u1')]);
    expect(clientIds()).toEqual(['p1', 'p2']);
  });

  it('os pesos de uma conta nunca seguem com a sessão de outra', async () => {
    await save('p1');
    setPendingOwner('u2');
    await expect(sendPending('u1')).resolves.toBe(0);
    await expect(sendPending('u2')).resolves.toBe(0);
    expect(server.requests).toHaveLength(0);
    expect(await waiting()).toEqual(['p1']);
  });

  it('se a pessoa sair a meio, os restantes ficam para quando voltar', async () => {
    await save('p1', 'p2');
    server.respond(() => {
      setPendingOwner(null);
      return created();
    });
    await expect(sendPending('u1')).resolves.toBe(1);
    expect(await waiting()).toEqual(['p2']);
  });

  // ERRO em src/api/pending.ts (sendPending): quem chama durante um envio recebe esse envio, mesmo que tenha pedido outra coisa.
  it('"Enviar agora" durante um envio automático também tenta os recusados', async () => {
    await save('p1');
    await addPending(pendingItem({ id: 'recusado', createdAt: '2027-03-20T09:00:00.000Z', error: 'Dados inválidos.' }));
    await Promise.all([sendPending('u1'), sendPending('u1', true)]);
    expect(await waiting()).toEqual([]);
  });

  // O mesmo erro, ao trocar de conta com um envio ainda a decorrer.
  it('ao trocar de conta a meio de um envio, os pesos da nova conta também seguem', async () => {
    await save('p1');
    await addPending(pendingItem({ id: 'da-u2', userId: 'u2' }));
    const first = sendPending('u1');
    setPendingOwner('u2');
    await Promise.all([first, sendPending('u2')]);
    expect(await waiting('u2')).toEqual([]);
  });
});
