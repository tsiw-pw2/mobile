import { createTwistDetector } from '@/lib/twist';

// Leituras [instante em ms, rotação à volta do eixo comprido em rad/s].
function run(readings: [number, number][], onTwist = jest.fn(), detector = createTwistDetector(onTwist)) {
  for (const [t, y] of readings) detector.feed({ x: 0, y, z: 0 }, t);
  return { onTwist, detector };
}

const twist = (start: number): [number, number][] => [[start, 6], [start + 200, -6], [start + 400, 6]];

describe('createTwistDetector', () => {
  it('reconhece rodar o pulso para um lado, para o outro e de volta', () => {
    expect(run(twist(0)).onTwist).toHaveBeenCalledTimes(1);
  });

  it('também funciona a começar pelo outro lado', () => {
    expect(run([[0, -6], [200, 6], [400, -6]]).onTwist).toHaveBeenCalledTimes(1);
  });

  it('não reage a uma só volta', () => {
    expect(run([[0, 6], [200, -6]]).onTwist).not.toHaveBeenCalled();
  });

  it('não reage a rodar sempre para o mesmo lado', () => {
    expect(run([[0, 6], [200, 6], [400, 6], [600, 6]]).onTwist).not.toHaveBeenCalled();
  });

  it('não reage a movimentos lentos', () => {
    expect(run([[0, 3], [200, -3], [400, 3]]).onTwist).not.toHaveBeenCalled();
  });

  it('não reage se as voltas forem muito espaçadas', () => {
    expect(run([[0, 6], [800, -6], [1600, 6]]).onTwist).not.toHaveBeenCalled();
  });

  it('não reage a abanar o telemóvel noutro eixo', () => {
    const onTwist = jest.fn();
    const detector = createTwistDetector(onTwist);
    [[0, 6], [200, -6], [400, 6]].forEach(([t, y]) => detector.feed({ x: 8, y, z: 2 }, t));
    expect(onTwist).not.toHaveBeenCalled();
  });

  it('ignora a oscilação do sensor logo a seguir a um pico', () => {
    expect(run([[0, 6], [30, -6], [60, 6]]).onTwist).not.toHaveBeenCalled();
  });

  it('não dispara duas vezes seguidas, mas volta a funcionar passados 2 segundos', () => {
    const { onTwist, detector } = run(twist(0));
    run(twist(600), onTwist, detector);
    expect(onTwist).toHaveBeenCalledTimes(1);
    run(twist(4000), onTwist, detector);
    expect(onTwist).toHaveBeenCalledTimes(2);
  });

  it('esquece o gesto a meio quando a app vai para segundo plano', () => {
    const { onTwist, detector } = run([[0, 6], [200, -6]]);
    detector.reset();
    detector.feed({ x: 0, y: 6, z: 0 }, 400);
    expect(onTwist).not.toHaveBeenCalled();
  });
});
