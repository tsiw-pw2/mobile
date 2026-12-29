import { palette } from '@/lib/theme';
import { bottlesFor, formatNumber, hoursInWords, wasteKind, wasteOrder, wasteSentence, wasteStripes } from '@/lib/waste';

const row = (typeName: string, weightKg: number) => ({ typeName, weightKg, units: 1 });

describe('wasteStripes', () => {
  it('ordena do mais pesado para o mais leve e escreve o peso com vírgula', () => {
    const stripes = wasteStripes([row('Vidro', 2.5), row('Plástico', 41.6), row('Metal', 7)]);
    expect(stripes.map((s) => [s.label, s.value])).toEqual([['Plástico', '42'], ['Metal', '7'], ['Vidro', '2,5']]);
  });

  it('deixa de fora os tipos sem peso', () => {
    expect(wasteStripes([row('Plástico', 0), row('Vidro', 1)]).map((s) => s.label)).toEqual(['Vidro']);
    expect(wasteStripes([])).toEqual([]);
  });

  it('com seis tipos, mostra quatro e junta os outros em "Resto" sem perder peso', () => {
    const rows = [row('Plástico', 30), row('Vidro', 20), row('Metal', 10), row('Beatas', 5), row('Papel', 3), row('Redes de pesca', 2)];
    const stripes = wasteStripes(rows);
    expect(stripes.map((s) => s.label)).toEqual(['Plástico', 'Vidro', 'Metal', 'Beatas', 'Resto']);
    expect(stripes[4].weight).toBe(5);
    expect(stripes.reduce((sum, s) => sum + s.weight, 0)).toBe(70);
  });

  it('com cinco tipos mostra-os todos, sem "Resto"', () => {
    const names = ['Plástico', 'Vidro', 'Metal', 'Beatas', 'Papel'];
    expect(wasteStripes(names.map((name, i) => row(name, 9 - i))).map((s) => s.label)).toEqual(names);
  });

  it('nunca repete cores, mesmo entre tipos que têm a mesma', () => {
    const stripes = wasteStripes([row('Metal', 5), row('Papel', 4), row('Beatas', 3), row('Redes de pesca', 2), row('Outros', 1)]);
    expect(new Set(stripes.map((s) => s.color)).size).toBe(5);
    expect(stripes[0].color).toBe(palette.sun);
  });

  it('usa o nome curto das redes de pesca', () => {
    expect(wasteStripes([row('Redes de pesca', 4)])[0].label).toBe('Redes');
  });
});

describe('textos dos resíduos', () => {
  it('um tipo desconhecido tem ícone próprio', () => {
    expect(wasteKind('Madeira').icon).toBe('package');
  });

  it('escreve os números à portuguesa', () => {
    expect(formatNumber(3.25)).toBe('3,3');
    expect(formatNumber(0.125, 3)).toBe('0,125');
  });

  it('compara o peso com garrafas de quilo e meio, no mínimo uma', () => {
    expect(bottlesFor(84)).toBe(56);
    expect(bottlesFor(0.2)).toBe(1);
  });

  it.each([
    [1, 'Em uma hora'],
    [3, 'Em três horas'],
    [3.5, 'Em 3,5 horas'],
    [12, 'Em 12 horas'],
  ])('%s horas lê-se "%s"', (hours, text) => {
    expect(hoursInWords(hours)).toBe(text);
  });

  it.each([
    ['Plástico', 'Foi o plástico'],
    ['Beatas', 'Foram as beatas'],
    ['Redes de pesca', 'Foram as redes'],
    ['Outros', 'Foram outros'],
  ])('%s: "%s"', (name, sentence) => {
    const { verb, noun } = wasteSentence(name);
    expect(`${verb} ${noun}`).toBe(sentence);
  });

  it('na lista para pesar, os desconhecidos ficam antes de "Outros"', () => {
    const names = ['Outros', 'Madeira', 'Papel', 'Plástico'];
    expect(names.sort((a, b) => wasteOrder(a) - wasteOrder(b))).toEqual(['Plástico', 'Papel', 'Madeira', 'Outros']);
  });
});
