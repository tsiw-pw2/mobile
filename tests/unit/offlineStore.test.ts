import * as SQLite from 'expo-sqlite';
import * as store from '@/lib/offlineStore';
import { pendingItem } from './helpers/data';
import { emptyDatabase } from './helpers/sqlite';

jest.mock('expo-sqlite', () => jest.requireActual('./helpers/sqlite'));

beforeEach(async () => {
  await store.listPending('u1');
  emptyDatabase();
});

describe('pesos guardados no telemóvel', () => {
  it('guarda tudo o que é preciso para enviar mais tarde', async () => {
    const item = pendingItem({ beachName: "Praia d'El Rei", actualWeightKg: 0.125 });
    await store.addPending(item);
    expect(await store.listPending('u1')).toEqual([item]);
  });

  it('devolve-os pela ordem em que foram registados', async () => {
    await store.addPending(pendingItem({ id: 'b', createdAt: '2027-01-01T00:00:01.000Z' }));
    await store.addPending(pendingItem({ id: 'a', createdAt: '2026-12-31T23:59:59.000Z' }));
    expect((await store.listPending('u1')).map((i) => i.id)).toEqual(['a', 'b']);
  });

  it('cada conta só vê os seus', async () => {
    await store.addPending(pendingItem({ id: 'meu' }));
    await store.addPending(pendingItem({ id: 'de-outra-conta', userId: 'u2' }));
    expect((await store.listPending('u1')).map((i) => i.id)).toEqual(['meu']);
  });

  it('apaga e assinala só o pedido', async () => {
    await store.addPending(pendingItem({ id: 'enviado' }));
    await store.addPending(pendingItem({ id: 'recusado' }));
    await store.addPending(pendingItem({ id: 'a-espera' }));
    await store.removePending('enviado');
    await store.setPendingError('recusado', 'Já não existe.');
    expect((await store.listPending('u1')).map((i) => [i.id, i.error])).toEqual([
      ['a-espera', null],
      ['recusado', 'Já não existe.'],
    ]);
  });

  it('continuam lá depois de fechar e abrir a app', async () => {
    await store.addPending(pendingItem());
    let reopened!: typeof store;
    jest.isolateModules(() => {
      reopened = jest.requireActual<typeof store>('@/lib/offlineStore');
    });
    expect(await reopened.listPending('u1')).toEqual([pendingItem()]);
  });

  it('os ids são UUID v4 e não se repetem', async () => {
    const ids = await Promise.all(Array.from({ length: 50 }, () => store.newId()));
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(new Set(ids).size).toBe(50);
  });
});

describe('cópia para abrir sem rede', () => {
  it('fica só a última, e pode ser apagada', async () => {
    expect(await store.readSnapshot()).toBeNull();
    await store.writeSnapshot('primeira');
    await store.writeSnapshot('segunda');
    expect(await store.readSnapshot()).toBe('segunda');
    await store.writeSnapshot(null);
    expect(await store.readSnapshot()).toBeNull();
  });
});

it('se a base de dados falhar ao abrir, volta a tentar no pedido seguinte', async () => {
  jest.mocked(SQLite.openDatabaseAsync).mockRejectedValueOnce(new Error('disco cheio'));
  let fresh!: typeof store;
  jest.isolateModules(() => {
    jest.doMock('expo-sqlite', () => SQLite);
    fresh = jest.requireActual<typeof store>('@/lib/offlineStore');
  });
  await expect(fresh.listPending('u1')).rejects.toThrow('disco cheio');
  await expect(fresh.listPending('u1')).resolves.toEqual([]);
});
