import { differenceInYears, format, isValid, parseISO, subYears } from 'date-fns';
import { ApiError } from '@/api/client';
import type { CampaignDetails, CampaignStatusKey, HistoryItem, Profile, Role } from '@/api/types';
import type { Tone } from './theme';

// --- Estados de campanha (mesmas chaves que a API) ---

export const CAMPAIGN_STATUSES: { key: CampaignStatusKey; label: string; tone: Tone }[] = [
  { key: 'planeada', label: 'Planeada', tone: 'neutral' },
  { key: 'aberta_inscricoes', label: 'Inscrições abertas', tone: 'emerald' },
  { key: 'encerrada_inscricoes', label: 'Inscrições encerradas', tone: 'amber' },
  { key: 'em_progresso', label: 'Em progresso', tone: 'sky' },
  { key: 'concluida', label: 'Concluída', tone: 'teal' },
  { key: 'cancelada', label: 'Cancelada', tone: 'red' },
];

export function statusInfo(key: CampaignStatusKey | string | undefined | null) {
  return CAMPAIGN_STATUSES.find((s) => s.key === key) ?? { key, label: '—', tone: 'neutral' as Tone };
}

// A API só aceita auto-inscrição quando a campanha está aberta a inscrições.
export const ENROLLABLE_STATUSES = new Set<CampaignStatusKey>(['aberta_inscricoes']);

// A API guarda este texto quando a campanha é criada sem informação; não é para voltar a enviar.
const NO_MEETING_LOCATION = 'Local a definir';

// Texto do campo "Informação / local de encontro" de uma campanha que já existe.
export function campaignInformation(c: Pick<CampaignDetails, 'description' | 'meetingLocation'>): string {
  return c.description ?? (c.meetingLocation === NO_MEETING_LOCATION ? '' : c.meetingLocation);
}

// --- Inscrições ---

export function registrationStatusLabel(status: number): string {
  if (status === 0) return 'Pendente';
  if (status === 1) return 'Confirmada';
  if (status === 2) return 'Cancelada';
  return String(status);
}

export function registrationStatusTone(status: number): Tone {
  if (status === 1) return 'emerald';
  if (status === 2) return 'neutral';
  return 'amber';
}

// Sem rede, `hasStarted` pode ser de antes do início: conta também a hora do telemóvel. A API volta a confirmar.
export function campaignHasStarted(campaign: CampaignDetails): boolean {
  if (campaign.hasStarted) return true;
  const start = `${campaign.startDate.slice(0, 10)} ${(campaign.meetingTime ?? '00:00').slice(0, 5)}`;
  return format(new Date(), 'yyyy-MM-dd HH:mm') >= start;
}

// O que aconteceu a uma inscrição, para o histórico.
export function participationInfo(item: HistoryItem): { label: string; tone: Tone } {
  if (item.status === 2) return { label: 'Inscrição cancelada', tone: 'neutral' };
  if (item.campaign.statusKey === 'cancelada') return { label: 'Campanha cancelada', tone: 'red' };
  if (item.attendance === true) return { label: 'Presença confirmada', tone: 'emerald' };
  if (item.attendance === false) return { label: 'Faltaste', tone: 'amber' };
  if (item.campaign.startDate > format(new Date(), 'yyyy-MM-dd')) {
    return { label: `Inscrição ${registrationStatusLabel(item.status).toLowerCase()}`, tone: registrationStatusTone(item.status) };
  }
  return { label: 'Presença por confirmar', tone: 'neutral' };
}

// --- Papéis ---

export function roleOf(profile: Profile | null | undefined): Role | null {
  if (!profile) return null;
  if (profile.role) return profile.role;
  if (profile.isAdmin) return 'admin';
  if (profile.isOrganizer) return 'organizer';
  return 'volunteer';
}

export function roleLabel(role: Role | null): string {
  if (role === 'admin') return 'Administrador';
  if (role === 'organizer') return 'Organizador';
  return 'Voluntário';
}

export function roleTone(role: Role | null): Tone {
  if (role === 'admin') return 'violet';
  if (role === 'organizer') return 'indigo';
  return 'neutral';
}

export function canManage(profile: Profile | null | undefined): boolean {
  const role = roleOf(profile);
  return role === 'admin' || role === 'organizer';
}

// --- Idade mínima para participar (16 anos, regra da API) ---

export const MIN_AGE = 16;

// Onde o seletor abre quando ainda não há data de nascimento.
export const DEFAULT_BIRTH_DATE = subYears(new Date(), 20);

export function ageFromBirthDate(iso: string | null | undefined): number | null {
  const birth = iso ? parseISO(iso) : null;
  return birth && isValid(birth) ? differenceInYears(new Date(), birth) : null;
}

export function enrollmentBlockMessage(profile: Profile | null): string | null {
  const age = ageFromBirthDate(profile?.birthDate);
  if (age == null) return 'Indica a tua data de nascimento no perfil para te inscreveres.';
  if (age < MIN_AGE) return `Precisas de ter pelo menos ${MIN_AGE} anos para te inscreveres.`;
  return null;
}

// Motivos da própria campanha (e não do perfil) que impedem a inscrição.
export function campaignBlockMessage(campaign: Pick<CampaignDetails, 'editStatus' | 'viewerEnrollBlockReason'>): string | null {
  if (!ENROLLABLE_STATUSES.has(campaign.editStatus)) return 'Esta campanha não está a aceitar inscrições.';
  if (campaign.viewerEnrollBlockReason === 'campaign_started') return 'Esta campanha já começou.';
  if (campaign.viewerEnrollBlockReason === 'campaign_full') return 'Esta campanha já não tem vagas.';
  return null;
}

export function vacanciesLabel(vacancies: number, enrolled: number): string {
  const free = Math.max(0, vacancies - enrolled);
  if (free === 0) return `Sem vagas (${vacancies} no total)`;
  return `${free} ${free === 1 ? 'vaga livre' : 'vagas livres'} de ${vacancies}`;
}

// --- Distritos (códigos aceites pela API) ---

export const DISTRICTS: { code: string; label: string }[] = [
  { code: 'viana_do_castelo', label: 'Viana do Castelo' },
  { code: 'braga', label: 'Braga' },
  { code: 'porto', label: 'Porto' },
  { code: 'vila_real', label: 'Vila Real' },
  { code: 'braganca', label: 'Bragança' },
  { code: 'aveiro', label: 'Aveiro' },
  { code: 'viseu', label: 'Viseu' },
  { code: 'guarda', label: 'Guarda' },
  { code: 'coimbra', label: 'Coimbra' },
  { code: 'castelo_branco', label: 'Castelo Branco' },
  { code: 'leiria', label: 'Leiria' },
  { code: 'santarem', label: 'Santarém' },
  { code: 'lisboa', label: 'Lisboa' },
  { code: 'portalegre', label: 'Portalegre' },
  { code: 'setubal', label: 'Setúbal' },
  { code: 'evora', label: 'Évora' },
  { code: 'beja', label: 'Beja' },
  { code: 'faro', label: 'Faro' },
];

// Enquadramento inicial dos mapas: Portugal continental.
export const PORTUGAL_REGION = { latitude: 39.6, longitude: -8.0, latitudeDelta: 6.4, longitudeDelta: 4.6 };

// A API devolve o distrito ora como nome ("Porto"), ora como código ("porto"); aceitamos ambos.
export function districtCodeFromLabel(value: string | null | undefined): string | null {
  const t = (value ?? '').trim().toLowerCase();
  return DISTRICTS.find((d) => d.code === t || d.label.toLowerCase() === t)?.code ?? null;
}

export function districtLabel(value: string | null | undefined): string {
  const code = districtCodeFromLabel(value);
  return DISTRICTS.find((d) => d.code === code)?.label ?? value ?? '—';
}

// --- Formatação ---

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  // Só a parte da data: com a hora, o fuso podia mudar o dia.
  const date = parseISO(iso.slice(0, 10));
  return isValid(date) ? format(date, 'dd/MM/yyyy') : iso;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = parseISO(iso);
  return isValid(date) ? format(date, 'dd/MM/yyyy HH:mm') : iso;
}

export function formatKg(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return '—';
  // Abaixo de 1 kg mostra os gramas: um punhado de beatas não é "0 kg".
  return `${n.toLocaleString('pt-PT', { maximumFractionDigits: n < 1 ? 3 : 1 })} kg`;
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '';
  return (first + last).toUpperCase();
}

const GENERIC_ERROR = 'Ocorreu um erro. Tenta outra vez.';

// Mensagem de erro para mostrar ao utilizador. Textos técnicos nunca chegam ao ecrã: ou têm tradução
// em API_MESSAGES, ou são trocados por uma mensagem geral conforme o tipo de erro.
export function errorMessage(e: unknown, fallback = GENERIC_ERROR): string {
  if (!(e instanceof Error)) return fallback;
  const known = API_MESSAGES[e.message];
  if (known) return known;
  // As mensagens já escritas para o utilizador (em português) são frases terminadas em ponto;
  // as técnicas, da API ou do JavaScript, não.
  if (e.message.endsWith('.')) return e.message;
  const status = e instanceof ApiError ? e.status : null;
  if (status === 403) return 'Não tens permissão para esta ação.';
  if (status === 404) return 'Já não encontrámos o que procuras. Pode ter sido eliminado.';
  if (status === 400) return 'Dados inválidos. Verifica os campos.';
  return fallback;
}

const INVALID_DATA = 'Dados inválidos. Verifica os campos.';
const NO_PERMISSION = 'Não tens permissão para esta ação.';
const SESSION_EXPIRED = 'Sessão expirada. Inicia sessão novamente.';

const API_MESSAGES: Record<string, string> = {
  'Invalid credentials': 'Credenciais inválidas.',
  'Account blocked': 'A tua conta está bloqueada.',
  'Invalid request': INVALID_DATA,
  'Validation failed': INVALID_DATA,
  'Validation error': INVALID_DATA,
  Forbidden: NO_PERMISSION,
  'Insufficient permissions': NO_PERMISSION,
  Unauthorized: SESSION_EXPIRED,
  'Token missing or invalid': SESSION_EXPIRED,
  'Token invalid or expired': SESSION_EXPIRED,
  'Invalid name, email or password': 'Nome, email ou palavra-passe inválidos.',
  'Unable to create account': 'Não foi possível criar a conta com estes dados.',
  'Email already in use': 'Esse email já está a ser usado.',
  'Invalid email': 'Email inválido.',
  'Invalid name': 'Nome inválido.',
  'Name is required': 'Indica o nome.',
  'Invalid password': 'Palavra-passe inválida.',
  'Invalid current password': 'A palavra-passe atual não está correta.',
  'Birth date is required': 'Indica a data de nascimento.',
  'Invalid birth date': 'Data de nascimento inválida.',
  'Minimum age not met': `Precisas de ter pelo menos ${MIN_AGE} anos.`,
  'Invalid phone': 'Telefone inválido.',
  'Invalid phone length': 'O telefone deve ter entre 9 e 15 dígitos.',
  'Phone must contain digits only': 'O telefone só pode conter dígitos.',
  'Invalid campaign dates': 'Datas da campanha inválidas.',
  'End date must be on or after start date': 'A data de fim não pode ser anterior ao início.',
  'Invalid vacancies': 'Número de vagas inválido.',
  'Municipality is required': 'Indica o concelho.',
  'District is required': 'Escolhe o distrito.',
  'Invalid district': 'Distrito inválido.',
  'Invalid latitude': 'Latitude inválida.',
  'Invalid longitude': 'Longitude inválida.',
  'Name or municipality too long': 'O nome ou o concelho é demasiado longo.',
  'Cannot delete beach while it is referenced': 'Esta praia está a ser usada em campanhas e não pode ser eliminada.',
  'Invalid comment body': 'Escreve um comentário válido.',
};
