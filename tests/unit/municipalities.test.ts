import { DISTRICTS } from '@/lib/domain';
import { municipalitiesOf } from '@/lib/municipalities';

const all = DISTRICTS.flatMap(({ code }) => municipalitiesOf(code));

describe('municipalitiesOf', () => {
  it('tem os 278 concelhos de Portugal continental, sem repetir nenhum', () => {
    expect(all).toHaveLength(278);
    expect(new Set(all).size).toBe(278);
  });

  // Números oficiais de concelhos por distrito.
  it.each([
    ['viana_do_castelo', 10],
    ['braga', 14],
    ['porto', 18],
    ['vila_real', 14],
    ['braganca', 12],
    ['aveiro', 19],
    ['viseu', 24],
    ['guarda', 14],
    ['coimbra', 17],
    ['castelo_branco', 11],
    ['leiria', 16],
    ['santarem', 21],
    ['lisboa', 16],
    ['portalegre', 15],
    ['setubal', 13],
    ['evora', 14],
    ['beja', 14],
    ['faro', 16],
  ])('%s tem %i concelhos', (code, count) => {
    expect(municipalitiesOf(code)).toHaveLength(count);
  });

  it('cada distrito inclui a sua capital', () => {
    for (const { code, label } of DISTRICTS) expect(municipalitiesOf(code)).toContain(label);
  });

  it('separa concelhos com nomes parecidos pelo distrito certo', () => {
    expect(municipalitiesOf('faro')).toContain('Vila Real de Santo António');
    expect(municipalitiesOf('coimbra')).toContain('Montemor-o-Velho');
    expect(municipalitiesOf('evora')).toContain('Montemor-o-Novo');
    expect(municipalitiesOf('evora')).toContain('Viana do Alentejo');
  });

  it('os nomes não têm espaços a mais nem estão vazios', () => {
    expect(all.filter((name) => !name || name !== name.trim() || name.includes('  '))).toEqual([]);
  });

  it('mostra cada lista por ordem alfabética em português', () => {
    const compare = new Intl.Collator('pt-PT').compare;
    for (const { code } of DISTRICTS) expect(municipalitiesOf(code)).toEqual([...municipalitiesOf(code)].sort(compare));
  });

  it('não devolve nada enquanto não há distrito, nem para um que não existe', () => {
    expect(municipalitiesOf('')).toEqual([]);
    expect(municipalitiesOf('acores')).toEqual([]);
  });
});
