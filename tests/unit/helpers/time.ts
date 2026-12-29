import { runInThisContext } from 'node:vm';

// O Jest dá a cada teste uma cópia de process.env; mudar aí o TZ não muda as datas. Este é o processo verdadeiro.
const realProcess = runInThisContext('process') as NodeJS.Process;

// Corre os testes do grupo noutro fuso e repõe o do computador no fim.
export function useTimeZone(zone: string) {
  let before: string | undefined;
  beforeAll(() => {
    before = realProcess.env.TZ;
    realProcess.env.TZ = zone;
  });
  afterAll(() => {
    if (before === undefined) delete realProcess.env.TZ;
    else realProcess.env.TZ = before;
  });
}

// Para o relógio num instante. As promessas continuam a correr normalmente.
export function freezeTime(now: Date | string) {
  jest.useFakeTimers({ now: new Date(now), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
}
