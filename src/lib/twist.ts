// Deteção do gesto "rodar o pulso duas vezes" a partir do giroscópio (rad/s).
// Conta picos de rotação à volta do eixo comprido do telemóvel (Y) que alternam de sentido
// (vai › volta › vai). Não usa acelerações bruscas, por isso não abre o menu do Expo Go
// (que reage ao abanar). Função pura para poder ser testada com leituras simuladas.

export type TwistOptions = {
  threshold?: number; // rad/s mínimos para um pico
  peaks?: number; // picos alternados necessários
  windowMs?: number;
  minGapMs?: number; // leituras mais próximas do que isto pertencem ao mesmo pico
  cooldownMs?: number;
  dominance?: number; // |y| tem de ser N vezes maior do que |x| e |z|
};

export function createTwistDetector(onTwist: () => void, opts: TwistOptions = {}) {
  const { threshold = 4.5, peaks: needed = 3, windowMs = 900, minGapMs = 80, cooldownMs = 2000, dominance = 1.5 } = opts;
  let peaks: { t: number; sign: number }[] = [];
  let lastFired = -Infinity;

  return {
    feed({ x, y, z }: { x: number; y: number; z: number }, now: number) {
      if (Math.abs(y) < threshold) return;
      if (Math.abs(y) < dominance * Math.max(Math.abs(x), Math.abs(z))) return;
      const sign = Math.sign(y);
      peaks = peaks.filter((p) => now - p.t < windowMs);
      const last = peaks[peaks.length - 1];
      if (last && last.sign === sign) {
        // Mesmo sentido: continua o mesmo pico (atualiza só o instante).
        last.t = now;
        return;
      }
      if (last && now - last.t < minGapMs) return;
      peaks.push({ t: now, sign });
      if (peaks.length >= needed && now - lastFired > cooldownMs) {
        lastFired = now;
        peaks = [];
        onTwist();
      }
    },
    reset() {
      peaks = [];
    },
  };
}
