import type { z } from 'zod';
import { ApiError } from '@/api/client';
import * as f from '@/lib/forms';
import { freezeTime } from './helpers/time';

beforeEach(() => freezeTime(new Date(2027, 2, 20, 10)));
afterEach(() => jest.useRealTimers());

// Mensagens por campo, como aparecem no ecrã.
function problems(schema: z.ZodType, values: unknown): Record<string, string> {
  const result = schema.safeParse(values);
  if (result.success) return {};
  return Object.fromEntries(result.error.issues.map((issue) => [issue.path.join('.'), issue.message]).reverse());
}

describe('criar conta', () => {
  const valid = { name: 'Ana Silva', email: 'ana@demo.pt', birthDate: '1998-05-10', password: 'segredo12', confirm: 'segredo12' };

  it('aceita dados certos e tira os espaços à volta', () => {
    expect(f.registerForm.parse({ ...valid, name: ' Ana Silva ', email: ' ana@demo.pt ' })).toEqual(valid);
  });

  it('vazio, explica o que falta em cada campo', () => {
    expect(problems(f.registerForm, { name: '', email: '', birthDate: '', password: '', confirm: '' })).toEqual({
      name: 'Escreve o teu nome.',
      email: 'Indica o email.',
      birthDate: 'Escolhe a data de nascimento.',
      password: 'A palavra-passe deve ter pelo menos 8 caracteres.',
    });
  });

  it.each(['ana', 'ana@', '@demo.pt', 'ana@demo', 'ana silva@demo.pt'])('recusa o email "%s"', (email) => {
    expect(problems(f.registerForm, { ...valid, email })).toEqual({ email: 'Email inválido.' });
  });

  it('exige 16 anos feitos', () => {
    expect(problems(f.registerForm, { ...valid, birthDate: '2011-03-20' })).toEqual({});
    expect(problems(f.registerForm, { ...valid, birthDate: '2011-03-21' })).toEqual({ birthDate: 'Ainda não tens 16 anos.' });
  });

  it.each(['1900-01-01', '2030-01-01', '1998-02-30', 'ontem'])('recusa a data de nascimento %s', (birthDate) => {
    expect(problems(f.registerForm, { ...valid, birthDate })).toEqual({ birthDate: 'Data de nascimento inválida.' });
  });

  it('palavra-passe com 8 caracteres serve, com 7 não', () => {
    expect(problems(f.registerForm, { ...valid, password: '12345678', confirm: '12345678' })).toEqual({});
    expect(problems(f.registerForm, { ...valid, password: '1234567', confirm: '1234567' })).toHaveProperty('password');
  });

  it('a palavra-passe tem de ser igual nas duas vezes', () => {
    expect(problems(f.registerForm, { ...valid, confirm: 'segredo13' })).toEqual({ confirm: 'As palavras-passe não coincidem.' });
    expect(problems(f.registerForm, { ...valid, confirm: '' })).toEqual({ confirm: 'As palavras-passe não coincidem.' });
  });

  it('nome até 150 caracteres', () => {
    expect(problems(f.registerForm, { ...valid, name: 'a'.repeat(150) })).toEqual({});
    expect(problems(f.registerForm, { ...valid, name: 'a'.repeat(151) })).toEqual({ name: 'O nome é demasiado longo.' });
  });
});

describe('entrar e recuperar a conta', () => {
  it('no login, a palavra-passe só não pode estar vazia', () => {
    expect(problems(f.loginForm, { email: 'ana@demo.pt', password: 'x' })).toEqual({});
    expect(problems(f.loginForm, { email: ' ', password: '' })).toEqual({ email: 'Indica o email.', password: 'Indica a palavra-passe.' });
  });

  it('o código tem 6 algarismos', () => {
    expect(problems(f.resetForm, { code: ' 012345 ', password: '12345678' })).toEqual({});
    for (const code of ['12345', '1234567', '12a456', '']) {
      expect(problems(f.resetForm, { code, password: '12345678' })).toEqual({ code: 'O código tem 6 algarismos.' });
    }
  });

  it('a nova palavra-passe tem de ser igual nas duas vezes', () => {
    expect(problems(f.passwordForm, { current: 'x', next: '12345678', confirm: '12345678' })).toEqual({});
    expect(problems(f.passwordForm, { current: 'x', next: '12345678', confirm: '12345679' })).toEqual({ confirm: 'As palavras-passe não coincidem.' });
  });

  it('avisa que não coincidem mesmo com outros campos por corrigir', () => {
    expect(problems(f.passwordForm, { current: '', next: '123', confirm: '456' })).toEqual({
      current: 'Indica a palavra-passe atual.',
      next: 'A nova palavra-passe deve ter pelo menos 8 caracteres.',
      confirm: 'As palavras-passe não coincidem.',
    });
  });
});

describe('perfil e entidade', () => {
  const valid = { name: 'Ana', email: 'ana@demo.pt', phone: '', birthDate: '' };

  it('telefone e data de nascimento são opcionais', () => {
    expect(problems(f.profileForm, valid)).toEqual({});
  });

  it.each(['912345678', '912 345 678', '+351 912 345 678'])('aceita o telefone %s', (phone) => {
    expect(problems(f.profileForm, { ...valid, phone })).toEqual({});
  });

  it.each(['91234567', '1234567890123456', 'abc'])('recusa o telefone %s', (phone) => {
    expect(problems(f.profileForm, { ...valid, phone })).toEqual({ phone: 'O número tem de ter 9 algarismos.' });
  });

  it('preenchida, a data de nascimento segue as mesmas regras', () => {
    expect(problems(f.profileForm, { ...valid, birthDate: '2015-01-01' })).toEqual({ birthDate: 'Ainda não tens 16 anos.' });
    expect(problems(f.profileForm, { ...valid, birthDate: '1998-02-30' })).toEqual({ birthDate: 'Data de nascimento inválida.' });
  });

  it('o email da entidade pode ficar vazio, mas não errado', () => {
    const entity = { entityName: '', entityMunicipality: '', entityEmail: '' };
    expect(problems(f.entityForm, entity)).toEqual({});
    expect(problems(f.entityForm, { ...entity, entityEmail: 'geral@' })).toEqual({ entityEmail: 'Email inválido.' });
  });

  it('o pedido para organizar precisa de todos os campos', () => {
    expect(problems(f.organizerRequestForm, { groupName: ' ', municipality: '', reason: '' })).toEqual({
      groupName: 'Escreve o nome do grupo ou entidade.',
      municipality: 'Escreve o concelho.',
      reason: 'Conta-nos porque queres organizar.',
    });
  });
});

describe('campanha', () => {
  const edit = {
    title: 'Limpeza de março',
    startDate: '2027-03-31',
    endDate: '',
    meetingTime: '09:30',
    endTime: '',
    meetingLocation: 'Bar da praia',
    information: '',
    whatToBring: ['Luvas'],
    vacancies: '',
  };
  const valid: f.CampaignValues = { ...edit, status: 'aberta_inscricoes', beachIds: ['b1'] };

  it('só com o obrigatório, serve', () => {
    expect(problems(f.campaignForm, valid)).toEqual({});
    expect(problems(f.campaignEditForm, edit)).toEqual({});
  });

  it('vazia, explica o que falta em cada campo', () => {
    const empty = { ...valid, title: ' ', startDate: '', meetingTime: '', meetingLocation: '', beachIds: [] };
    expect(problems(f.campaignForm, empty)).toEqual({
      title: 'Escreve o nome da limpeza.',
      startDate: 'Escolhe o dia.',
      meetingTime: 'Escolhe a hora de início.',
      meetingLocation: 'Escreve o ponto de encontro.',
      beachIds: 'Escolhe pelo menos uma praia.',
    });
  });

  it('o último dia pode ser o mesmo ou do mês seguinte, mas não anterior', () => {
    expect(problems(f.campaignForm, { ...valid, endDate: '2027-03-31' })).toEqual({});
    expect(problems(f.campaignForm, { ...valid, endDate: '2027-04-01' })).toEqual({});
    expect(problems(f.campaignForm, { ...valid, endDate: '2027-03-30' })).toEqual({ endDate: 'O último dia não pode ser antes do primeiro.' });
  });

  it('o fim tem de ser depois do início', () => {
    expect(problems(f.campaignForm, { ...valid, endTime: '09:31' })).toEqual({});
    expect(problems(f.campaignForm, { ...valid, endTime: '09:30' })).toEqual({ endTime: 'O fim tem de ser depois do início.' });
  });

  it('mostra os erros das datas ao mesmo tempo que os dos outros campos', () => {
    expect(problems(f.campaignForm, { ...valid, title: '', endDate: '2027-03-01', endTime: '08:00' })).toEqual({
      title: 'Escreve o nome da limpeza.',
      endDate: 'O último dia não pode ser antes do primeiro.',
      endTime: 'O fim tem de ser depois do início.',
    });
  });

  it('vagas de 1 a 100 000, ou vazio', () => {
    for (const vacancies of ['', '1', ' 20 ', '100000']) expect(problems(f.campaignForm, { ...valid, vacancies })).toEqual({});
    for (const vacancies of ['0', '-5', '2,5', '100001', 'vinte']) {
      expect(problems(f.campaignForm, { ...valid, vacancies })).toEqual({ vacancies: 'Indica um número entre 1 e 100 000.' });
    }
  });

  it('para a API: um só dia, sem hora de fim e sem limite', () => {
    expect(f.campaignDraft(valid)).toMatchObject({ startDate: '2027-03-31', endDate: '2027-03-31', endTime: null, vacancies: null });
  });

  it('para a API: mantém o que foi preenchido e envia as vagas como número', () => {
    expect(f.campaignDraft({ ...valid, endDate: '2027-04-02', endTime: '12:30', vacancies: '20' })).toMatchObject({
      endDate: '2027-04-02',
      endTime: '12:30',
      vacancies: 20,
      beachIds: ['b1'],
    });
  });
});

describe('coordenadas da praia', () => {
  it.each([
    ['41,177', 41.177],
    ['-8.692', -8.692],
    [' 41,177 ', 41.177],
    ['0', 0],
    ['41', 41],
  ])('"%s" lê-se %s', (text, value) => {
    expect(f.parseCoordinate(text)).toBe(value);
  });

  it.each(['', 'abc', '41,1,2', '41°', '1e3', '41,', '--8'])('"%s" não é uma coordenada', (text) => {
    expect(f.parseCoordinate(text)).toBeNaN();
  });

  const valid = { name: 'Praia Nova', municipality: 'Matosinhos', district: 'porto', latitude: '41,177', longitude: '-8,692' };

  it('aceita vírgula e os valores no limite', () => {
    expect(problems(f.beachForm, valid)).toEqual({});
    expect(problems(f.beachForm, { ...valid, latitude: '-90', longitude: '180' })).toEqual({});
  });

  it('recusa valores fora do mapa ou que não são números', () => {
    expect(problems(f.beachForm, { ...valid, latitude: '90,1', longitude: '-180,1' })).toEqual({
      latitude: 'Latitude inválida.',
      longitude: 'Longitude inválida.',
    });
    expect(problems(f.beachForm, { ...valid, latitude: 'norte' })).toEqual({ latitude: 'Latitude inválida.' });
  });

  it('vazia, diz o que falta sem repetir mensagens', () => {
    const empty = { name: '', municipality: '', district: '', latitude: '', longitude: '' };
    expect(f.beachForm.safeParse(empty).error?.issues.map((i) => i.message)).toEqual([
      'Indica o nome da praia.',
      'Escolhe o concelho.',
      'Escolhe o distrito.',
      'Indica a latitude.',
      'Indica a longitude.',
    ]);
  });
});

describe('peso', () => {
  it.each([
    ['2,5', 2.5],
    ['2.5', 2.5],
    [' 12 ', 12],
    ['0,001', 0.001],
    ['99999,999', 99999.999],
  ])('"%s" são %s kg', (text, kg) => {
    expect(f.weightProblem(text)).toBeNull();
    expect(f.parseWeight(text)).toBe(kg);
  });

  it.each([
    ['', 'Escreve o peso em quilos.'],
    ['  ', 'Escreve o peso em quilos.'],
    ['0', 'O peso tem de ser maior do que zero.'],
    ['0,0', 'O peso tem de ser maior do que zero.'],
    ['-2', 'Este peso não é válido.'],
    ['2,5,1', 'Este peso não é válido.'],
    ['2,', 'Este peso não é válido.'],
    ['dois', 'Este peso não é válido.'],
    ['100000', 'O peso é demasiado alto.'],
  ])('"%s": %s', (text, message) => {
    expect(f.weightProblem(text)).toBe(message);
  });
});

describe('erros do servidor no formulário', () => {
  const show = (e: unknown, values: Record<string, string>) => {
    const setError = jest.fn();
    f.showServerError(e, values, setError);
    const [field, error] = setError.mock.calls[0];
    return [field, error.message];
  };

  it('aparece junto do campo a que pertence', () => {
    expect(show(new ApiError(409, 'Email already in use'), { email: '' })).toEqual(['email', 'Esse email já está a ser usado.']);
  });

  it('por cima do botão, se o formulário não tiver esse campo ou não se souber qual é', () => {
    expect(show(new ApiError(400, 'Invalid phone'), { email: '' })).toEqual(['root', 'Telefone inválido.']);
    expect(show(new ApiError(500, 'boom'), { email: '' })).toEqual(['root', 'Ocorreu um erro. Tenta outra vez.']);
  });
});
