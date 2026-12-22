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

export const campaignForm = z
  .object({
    title: z.string().trim().min(1, 'Indica um título.'),
    startDate: z.string().min(1, 'Indica a data de início.'),
    endDate: z.string(),
    meetingTime: z.string().min(1, 'Indica a hora de encontro.'),
    information: z.string().trim(),
    status: z.enum(['planeada', 'aberta_inscricoes', 'encerrada_inscricoes', 'em_progresso', 'concluida', 'cancelada']),
    district: z.string().min(1, 'Escolhe o distrito.'),
    beachIds: z.array(z.string()).min(1, 'Escolhe pelo menos uma praia.'),
  })
  .refine((v) => !v.endDate || !v.startDate || v.endDate >= v.startDate, {
    path: ['endDate'],
    error: 'A data de fim não pode ser anterior ao início.',
    when: () => true,
  });

export const collectionForm = z.object({
  beachId: z.string().min(1, 'Escolhe a praia.'),
  wasteId: z.string().min(1, 'Escolhe o tipo de resíduo.'),
  quantity: z.string().trim().regex(/^0*[1-9]\d*$/, 'A quantidade deve ser um número inteiro positivo.'),
  // Aceita vírgula ou ponto; vazio significa "calcular uma estimativa".
  weight: z.string().trim().regex(/^(\d+([.,]\d+)?)?$/, 'Peso inválido.'),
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
  'End date must be on or after start date': 'endDate',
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
