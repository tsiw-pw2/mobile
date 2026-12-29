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

// Vazia passa: no perfil é opcional e, ao criar conta, o "Escolhe a data" vem antes.
const birthDate = z
  .string()
  .refine((iso) => iso === '' || hasValidAge(iso), { error: 'Data de nascimento inválida.', abort: true })
  .refine((iso) => iso === '' || (ageFromBirthDate(iso) ?? 0) >= MIN_AGE, `Ainda não tens ${MIN_AGE} anos.`);

// --- Conta ---

export const loginForm = z.object({
  email: z.string().trim().min(1, 'Indica o email.'),
  password: z.string().min(1, 'Indica a palavra-passe.'),
});

export const recoverForm = z.object({ email });

export const resetForm = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'O código tem 6 algarismos.'),
  password: newPassword,
});

export const registerForm = z
  .object({
    name: z.string().trim().min(2, 'Escreve o teu nome.').max(150, 'O nome é demasiado longo.'),
    email,
    birthDate: z.string().min(1, { error: 'Escolhe a data de nascimento.', abort: true }).pipe(birthDate),
    password: newPassword,
    confirm: z.string(),
  })
  .refine((v) => v.confirm === v.password, {
    path: ['confirm'],
    error: 'As palavras-passe não coincidem.',
    when: () => true,
  });

export type RegisterValues = z.infer<typeof registerForm>;

export const profileForm = z.object({
  name: z.string().trim().min(1, 'Escreve o teu nome.').max(150, 'O nome é demasiado longo.'),
  email,
  phone: z
    .string()
    .trim()
    .refine((v) => {
      const digits = v.replace(/\D/g, '').length;
      return v === '' || (digits >= 9 && digits <= 15);
    }, 'O número tem de ter 9 algarismos.'),
  birthDate,
});

export const entityForm = z.object({
  entityName: z.string().trim().max(150, 'O nome é demasiado longo.'),
  entityMunicipality: z.string().trim().max(128, 'O concelho é demasiado longo.'),
  entityEmail: z.union([z.literal(''), email]),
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

export const organizerRequestForm = z.object({
  groupName: z.string().trim().min(1, 'Escreve o nome do grupo ou entidade.').max(150, 'O nome é demasiado longo.'),
  municipality: z.string().trim().min(1, 'Escreve o concelho.').max(128, 'O concelho é demasiado longo.'),
  reason: z.string().trim().min(1, 'Conta-nos porque queres organizar.').max(1000, 'O texto é demasiado longo.'),
});

// --- Campanhas ---

const campaignFields = {
  title: z.string().trim().min(1, 'Escreve o nome da limpeza.').max(255, 'O nome é demasiado longo.'),
  startDate: z.string().min(1, 'Escolhe o dia.'),
  endDate: z.string(),
  meetingTime: z.string().min(1, 'Escolhe a hora de início.'),
  endTime: z.string(),
  meetingLocation: z.string().trim().min(1, 'Escreve o ponto de encontro.').max(255, 'O texto é demasiado longo.'),
  information: z.string().trim().max(8000, 'O texto é demasiado longo.'),
  whatToBring: z.array(z.string()),
  // Vazio significa "sem limite".
  vacancies: z
    .string()
    .trim()
    .refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 100000), 'Indica um número entre 1 e 100 000.'),
};

type Dates = { startDate: string; endDate: string; meetingTime: string; endTime: string };

const endsAfterStart = (v: Dates) => !v.endDate || !v.startDate || v.endDate >= v.startDate;
const endDateRule = { path: ['endDate'], error: 'O último dia não pode ser antes do primeiro.', when: () => true };
const endTimeAfterStart = (v: Dates) => !v.endTime || !v.meetingTime || v.endTime > v.meetingTime;
const endTimeRule = { path: ['endTime'], error: 'O fim tem de ser depois do início.', when: () => true };

// O distrito vem das praias escolhidas, que têm de ser todas do mesmo.
export const campaignForm = z
  .object({
    ...campaignFields,
    status: z.enum(['planeada', 'aberta_inscricoes', 'encerrada_inscricoes', 'em_progresso', 'concluida', 'cancelada']),
    beachIds: z.array(z.string()).min(1, 'Escolhe pelo menos uma praia.'),
  })
  .refine(endsAfterStart, endDateRule)
  .refine(endTimeAfterStart, endTimeRule);

// A API não deixa mudar as praias depois de criar; o estado muda-se na página da campanha.
export const campaignEditForm = z.object(campaignFields).refine(endsAfterStart, endDateRule).refine(endTimeAfterStart, endTimeRule);

export type CampaignValues = z.infer<typeof campaignForm>;
export type CampaignEditValues = z.infer<typeof campaignEditForm>;

// Do formulário para a API: sem data de fim, a campanha dura um dia.
export function campaignDraft<T extends CampaignEditValues>(values: T) {
  return {
    ...values,
    endDate: values.endDate || values.startDate,
    endTime: values.endTime || null,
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
  municipality: z.string().trim().min(1, 'Escolhe o concelho.').max(128, 'O concelho é demasiado longo.'),
  district: z.string().min(1, 'Escolhe o distrito.'),
  latitude: coordinate(90, 'Indica a latitude.', 'Latitude inválida.'),
  longitude: coordinate(180, 'Indica a longitude.', 'Longitude inválida.'),
});

// --- Recolhas ---

export const parseWeight = (value: string) => Number(value.trim().replace(',', '.'));

// Mensagem se o peso (em quilos, com vírgula ou ponto) não servir; null se servir.
export function weightProblem(value: string): string | null {
  const text = value.trim();
  if (!text) return 'Escreve o peso em quilos.';
  if (!/^\d+([.,]\d+)?$/.test(text)) return 'Este peso não é válido.';
  const kg = parseWeight(text);
  if (kg < 0.001) return 'O peso tem de ser maior do que zero.';
  return kg >= 100_000 ? 'O peso é demasiado alto.' : null;
}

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
  'O código não está certo ou já expirou.': 'code',
  'Name or municipality too long': 'name',
  'Municipality is required': 'municipality',
  'District is required': 'district',
  'Invalid district': 'district',
  'Invalid latitude': 'latitude',
  'Invalid longitude': 'longitude',
  'End date must be on or after start date': 'endDate',
  'Invalid vacancies': 'vacancies',
  'Invalid meeting location': 'meetingLocation',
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
