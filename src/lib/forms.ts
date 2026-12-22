import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '@/api/client';
import { ageFromBirthDate, errorMessage, MIN_AGE } from './domain';

// --- Regras partilhadas ---

const email = z.string().trim().min(1, 'Indica o email.').pipe(z.email('Email inválido.'));
const newPassword = z.string().min(8, 'A palavra-passe deve ter pelo menos 8 caracteres.');

function hasValidAge(iso: string): boolean {
  const age = ageFromBirthDate(iso);
  return age != null && age >= 0 && age <= 120;
}

const birthDate = z
  .string()
  .refine(hasValidAge, { error: 'Data de nascimento inválida.', abort: true })
  .refine((iso) => (ageFromBirthDate(iso) ?? 0) >= MIN_AGE, `Precisas de ter pelo menos ${MIN_AGE} anos.`);

// --- Conta ---

export const loginForm = z.object({
  email: z.string().trim().min(1, 'Indica o email.'),
  password: z.string().min(1, 'Indica a palavra-passe.'),
});

export const registerForm = z
  .object({
    name: z.string().trim().min(2, 'Indica o teu nome.').max(150, 'O nome é demasiado longo.'),
    email,
    birthDate: z.string().min(1, { error: 'Indica a data de nascimento.', abort: true }).pipe(birthDate),
    password: newPassword,
    confirm: z.string(),
  })
  .refine((v) => v.confirm === v.password, {
    path: ['confirm'],
    error: 'As palavras-passe não coincidem.',
    when: () => true,
  });

export const profileForm = z.object({
  name: z.string().trim().min(1, 'Indica o teu nome.').max(150, 'O nome é demasiado longo.'),
  email,
  phone: z
    .string()
    .trim()
    .refine((v) => {
      const digits = v.replace(/\D/g, '').length;
      return v === '' || (digits >= 9 && digits <= 15);
    }, 'O telefone deve ter entre 9 e 15 dígitos.'),
  birthDate: z.union([z.literal(''), birthDate]),
});

export const passwordForm = z
  .object({
    current: z.string().min(1, 'Indica a palavra-passe atual.'),
    next: z.string().min(8, 'A nova palavra-passe deve ter pelo menos 8 caracteres.'),
    confirm: z.string(),
  })
  .refine((v) => v.confirm === v.next, {
    path: ['confirm'],
    error: 'As palavras-passe não coincidem.',
    when: () => true,
  });

// --- Campanhas ---

const campaignFields = {
  title: z.string().trim().min(1, 'Indica um título.').max(255, 'O título é demasiado longo.'),
  startDate: z.string().min(1, 'Indica a data de início.'),
  endDate: z.string(),
  meetingTime: z.string().min(1, 'Indica a hora de encontro.'),
  information: z.string().trim().max(8000, 'O texto é demasiado longo.'),
  // Vazio significa "sem limite".
  vacancies: z
    .string()
    .trim()
    .refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 100000), 'Indica um número entre 1 e 100 000.'),
};

const endsAfterStart = (v: { startDate: string; endDate: string }) =>
  !v.endDate || !v.startDate || v.endDate >= v.startDate;
const endDateRule = {
  path: ['endDate'],
  error: 'A data de fim não pode ser anterior ao início.',
  when: () => true,
};

export const campaignForm = z
  .object({
    ...campaignFields,
    status: z.enum(['planeada', 'aberta_inscricoes', 'encerrada_inscricoes', 'em_progresso', 'concluida', 'cancelada']),
    district: z.string().min(1, 'Escolhe o distrito.'),
    beachIds: z.array(z.string()).min(1, 'Escolhe pelo menos uma praia.'),
  })
  .refine(endsAfterStart, endDateRule);

// A API não deixa mudar as praias nem o distrito depois de criar; o estado muda-se no ecrã da campanha.
export const campaignEditForm = z.object(campaignFields).refine(endsAfterStart, endDateRule);

export type CampaignEditValues = z.infer<typeof campaignEditForm>;

// Do formulário para a API: sem data de fim, a campanha dura um dia.
export function campaignDraft<T extends CampaignEditValues>(values: T) {
  return {
    ...values,
    endDate: values.endDate || values.startDate,
    vacancies: values.vacancies ? Number(values.vacancies) : null,
  };
}

// --- Praias ---

// Aceita vírgula ou ponto. Devolve NaN se não for um número.
export function parseCoordinate(value: string): number {
  const text = value.trim().replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : NaN;
}

const coordinate = (max: number, missing: string, invalid: string) =>
  z
    .string()
    .trim()
    .min(1, { error: missing, abort: true })
    .refine((v) => Math.abs(parseCoordinate(v)) <= max, invalid);

export const beachForm = z.object({
  name: z.string().trim().min(1, 'Indica o nome da praia.').max(255, 'O nome é demasiado longo.'),
  municipality: z.string().trim().min(1, 'Indica o concelho.').max(128, 'O concelho é demasiado longo.'),
  district: z.string().min(1, 'Escolhe o distrito.'),
  latitude: coordinate(90, 'Indica a latitude.', 'Latitude inválida.'),
  longitude: coordinate(180, 'Indica a longitude.', 'Longitude inválida.'),
});

// --- Recolhas ---

export const parseWeight = (value: string) => Number(value.trim().replace(',', '.'));

export const collectionForm = z.object({
  beachId: z.string().min(1, 'Escolhe a praia.'),
  wasteId: z.string().min(1, 'Escolhe o tipo de resíduo.'),
  quantity: z.string().trim().regex(/^0*[1-9]\d*$/, 'A quantidade deve ser um número inteiro positivo.'),
  // Em quilos, com vírgula ou ponto.
  weight: z
    .string()
    .trim()
    .min(1, { error: 'Indica o peso em quilos.', abort: true })
    .regex(/^\d+([.,]\d+)?$/, { error: 'Peso inválido.', abort: true })
    .refine((v) => parseWeight(v) >= 0.001, 'O peso deve ser maior do que zero.')
    .refine((v) => parseWeight(v) < 100_000, 'O peso é demasiado alto.'),
});

// --- Erros da API ---

// A API nem sempre diz qual é o campo; nestes casos a mensagem chega para o saber.
const FIELD_BY_MESSAGE: Record<string, string> = {
  'Email already in use': 'email',
  'Invalid email': 'email',
  'Invalid name': 'name',
  'Name is required': 'name',
  'Birth date is required': 'birthDate',
  'Invalid birth date': 'birthDate',
  'Minimum age not met': 'birthDate',
  'Invalid phone': 'phone',
  'Invalid phone length': 'phone',
  'Phone must contain digits only': 'phone',
  'Invalid current password': 'current',
  'Name or municipality too long': 'name',
  'Municipality is required': 'municipality',
  'District is required': 'district',
  'Invalid district': 'district',
  'Invalid latitude': 'latitude',
  'Invalid longitude': 'longitude',
  'End date must be on or after start date': 'endDate',
  'Invalid vacancies': 'vacancies',
};

// Mostrar o erro do servidor junto do campo a que pertence, se o formulário o tiver; senão, por cima do botão.
export function showServerError<T extends FieldValues>(
  e: unknown,
  values: T,
  setError: UseFormSetError<T>,
  fallback?: string,
) {
  const field = e instanceof ApiError ? FIELD_BY_MESSAGE[e.message] : undefined;
  const target = field && field in values ? (field as FieldPath<T>) : 'root';
  setError(target, { type: 'server', message: errorMessage(e, fallback) }, { shouldFocus: target !== 'root' });
}
