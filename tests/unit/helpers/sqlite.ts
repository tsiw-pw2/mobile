import { runInThisContext } from 'node:vm';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';

// O expo-sqlite sobre o SQLite do Node, em memória: as instruções SQL da app correm mesmo.
// A base de dados fica em globalThis para sobreviver a "fechar e abrir a app" (jest.isolateModules).

const store = globalThis as { testDatabase?: DatabaseSync };

function create(): DatabaseSync {
  const realProcess = runInThisContext('process') as NodeJS.Process;
  const { emitWarning } = realProcess;
  // O módulo ainda é experimental no Node e avisa sempre que é carregado.
  realProcess.emitWarning = () => {};
  try {
    const sqlite = jest.requireActual<typeof import('node:sqlite')>('node:sqlite');
    return new sqlite.DatabaseSync(':memory:');
  } finally {
    realProcess.emitWarning = emitWarning;
  }
}

export const openDatabaseAsync = jest.fn(async () => {
  const db = (store.testDatabase ??= create());
  return {
    execAsync: async (sql: string) => db.exec(sql),
    runAsync: async (sql: string, ...params: SQLInputValue[]) => db.prepare(sql).run(...params),
    getFirstAsync: async (sql: string, ...params: SQLInputValue[]) => db.prepare(sql).get(...params) ?? null,
    getAllAsync: async (sql: string, ...params: SQLInputValue[]) => db.prepare(sql).all(...params).map((row) => ({ ...row })),
  };
});

export function emptyDatabase() {
  store.testDatabase?.exec('DELETE FROM pending_collection; DELETE FROM snapshot;');
}
