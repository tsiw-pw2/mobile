import type { z } from 'zod';
import { api, ApiError, query, setToken, unwrap, unwrapList } from './client';
import {
  beachSchema,
  campaignDetailsSchema,
  campaignListItemSchema,
  commentSchema,
  dashboardSchema,
  historyItemSchema,
  impactSchema,
  publicMapSchema,
  profileSchema,
  registrationSchema,
  wasteCollectionSchema,
  wasteItemSchema,
} from './schemas';
import { campaignInformation } from '@/lib/domain';
import type {
  Beach,
  BeachDraft,
  CampaignDetails,
  CampaignListItem,
  CampaignStatusKey,
  DashboardOverview,
  Impact,
  PublicMap,
  Paginated,
  Profile,
  Registration,
} from './types';

// --- Validação das respostas ---

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  if (__DEV__) console.warn('Resposta da API fora do formato esperado:', result.error.issues);
  throw new ApiError(500, 'O servidor devolveu dados inesperados. Tenta outra vez.');
}

function parseList<T>(schema: z.ZodType<T>, body: unknown): Paginated<T> {
  const list = unwrapList<unknown>(body);
  return { ...list, items: list.items.map((item) => parse(schema, item)) };
}

// --- Sessões e conta ---

export async function login(email: string, password: string): Promise<void> {
  const body = await api<{ token?: string }>('/sessions', {
    method: 'POST',
    body: { email: email.trim(), password },
    auth: false,
  });
  if (!body?.token) throw new Error('Não foi possível iniciar sessão. Tenta outra vez.');
  await setToken(body.token);
}

export async function register(name: string, email: string, password: string, birthDate: string): Promise<void> {
  const body = await api<{ token?: string; session?: { token?: string } }>('/users', {
    method: 'POST',
    body: { name: name.trim(), email: email.trim(), password, birthDate },
    auth: false,
  });
  const token = body?.session?.token ?? body?.token;
  if (!token) throw new Error('Conta criada, mas não foi possível iniciar sessão.');
  await setToken(token);
}

export async function logout(): Promise<void> {
  try {
    await api('/sessions/current', { method: 'DELETE', auth: false });
  } finally {
    await setToken(null);
  }
}

export async function getProfile(): Promise<Profile> {
  return parse(profileSchema, unwrap(await api('/users/me')));
}

export async function updateProfile(payload: {
  name: string;
  email: string;
  phone: string;
  birthDate: string;
}): Promise<Profile> {
  return parse(profileSchema, unwrap(await api('/users/me', { method: 'PATCH', body: payload })));
}

// A API renova a sessão ao mudar a palavra-passe e devolve um novo JWT.
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const body = await api<{ token?: string }>('/users/me/password', {
    method: 'PATCH',
    body: { currentPassword, newPassword },
  });
  if (body?.token) await setToken(body.token);
}

// --- Campanhas ---

export type CampaignScope = 'all' | 'mine' | 'organizing' | 'participating';

export async function listCampaigns(params: {
  page: number;
  pageSize?: number;
  q?: string;
  status?: CampaignStatusKey[];
  scope?: CampaignScope;
  district?: string;
  beach?: string;
  from?: string;
  to?: string;
}) {
  const body = await api(
    `/campaigns${query({
      page: params.page,
      pageSize: params.pageSize ?? 10,
      q: params.q,
      status: params.status,
      district: params.district,
      beach: params.beach,
      from: params.from,
      to: params.to,
      scope: params.scope && params.scope !== 'all' ? params.scope : undefined,
    })}`,
  );
  return parseList(campaignListItemSchema, body);
}

export async function getCampaign(id: string): Promise<CampaignDetails> {
  const body = await api<{ links?: Record<string, unknown> }>(`/campaigns/${id}`);
  // A API só inclui um link quando a ação é permitida; sem link, a interface esconde essa parte.
  const links = body?.links ?? {};
  return {
    ...parse(campaignDetailsSchema, unwrap(body)),
    permissions: {
      manage: 'update' in links,
      remove: 'delete' in links,
      registrations: 'registrations' in links,
      comments: 'comments' in links,
      collections: 'wasteCollections' in links,
    },
  };
}

export async function createCampaign(draft: {
  title: string;
  meetingTime: string;
  startDate: string;
  endDate: string;
  status: CampaignStatusKey;
  information: string;
  vacancies: number | null;
  district: string;
  beachIds: string[];
}): Promise<CampaignListItem> {
  return parse(campaignListItemSchema, unwrap(await api('/campaigns', { method: 'POST', body: draft })));
}

export type CampaignChanges = Partial<{
  title: string;
  meetingTime: string;
  startDate: string;
  endDate: string;
  status: CampaignStatusKey;
  information: string;
  vacancies: number | null;
}>;

// O PATCH da API exige o corpo completo da campanha: juntamos as alterações aos dados atuais.
export async function updateCampaign(campaign: CampaignDetails, changes: CampaignChanges): Promise<void> {
  await api(`/campaigns/${campaign.id}`, {
    method: 'PATCH',
    body: {
      title: campaign.title,
      meetingTime: (campaign.meetingTime ?? '09:00').slice(0, 5),
      startDate: campaign.startDate,
      endDate: campaign.endDate,
      status: campaign.editStatus,
      information: campaignInformation(campaign),
      ...changes,
    },
  });
}

export async function deleteCampaign(id: string): Promise<void> {
  await api(`/campaigns/${id}`, { method: 'DELETE' });
}

export async function getPublicMap(): Promise<PublicMap> {
  const { items, beaches } = parse(publicMapSchema, await api('/campaigns/public-map', { auth: false }));
  return { pins: items, beaches };
}

// --- Impacto e histórico do próprio utilizador ---

export async function getMyImpact(): Promise<Impact> {
  return parse(impactSchema, unwrap(await api('/users/me/impact')));
}

export async function listMyRegistrations(page = 1) {
  return parseList(historyItemSchema, await api(`/users/me/registrations${query({ page, pageSize: 20 })}`));
}

// --- Inscrições ---

export async function enroll(campaignId: string): Promise<Registration> {
  return parse(registrationSchema, unwrap(await api(`/campaigns/${campaignId}/registrations`, { method: 'POST' })));
}

export async function listRegistrations(campaignId: string, page = 1) {
  return parseList(
    registrationSchema,
    await api(`/campaigns/${campaignId}/registrations${query({ page, pageSize: 50 })}`),
  );
}

export async function patchRegistration(
  campaignId: string,
  registrationId: string,
  body: { status?: number; attendance?: boolean | null },
): Promise<Registration> {
  return parse(
    registrationSchema,
    unwrap(await api(`/campaigns/${campaignId}/registrations/${registrationId}`, { method: 'PATCH', body })),
  );
}

// --- Comentários ---

export async function listComments(campaignId: string, page = 1) {
  return parseList(commentSchema, await api(`/campaigns/${campaignId}/comments${query({ page, pageSize: 50 })}`));
}

export async function postComment(campaignId: string, body: string): Promise<void> {
  await api(`/campaigns/${campaignId}/comments`, { method: 'POST', body: { body } });
}

export async function setCommentVisibility(campaignId: string, commentId: string, isVisible: boolean) {
  await api(`/campaigns/${campaignId}/comments/${commentId}`, { method: 'PATCH', body: { isVisible } });
}

// --- Recolhas de resíduos ---

export async function listWasteCollections(campaignId: string, page = 1) {
  return parseList(
    wasteCollectionSchema,
    await api(`/campaigns/${campaignId}/waste-collections${query({ page, pageSize: 50 })}`),
  );
}

export async function createWasteCollection(
  campaignId: string,
  body: { clientId: string; beachId: string; wasteId: string; unitQuantity: number; actualWeightKg: number },
): Promise<void> {
  await api(`/campaigns/${campaignId}/waste-collections`, { method: 'POST', body });
}

export async function deleteWasteCollection(campaignId: string, collectionId: string): Promise<void> {
  await api(`/campaigns/${campaignId}/waste-collections/${collectionId}`, { method: 'DELETE' });
}

// --- Catálogo ---

export async function listBeaches(params: { page: number; pageSize?: number; q?: string }) {
  return parseList(
    beachSchema,
    await api(`/beaches${query({ page: params.page, pageSize: params.pageSize ?? 20, q: params.q })}`),
  );
}

// Todas as praias, página a página (a API dá no máximo 100 de cada vez).
export async function listAllBeaches(): Promise<Beach[]> {
  const beaches: Beach[] = [];
  for (let page = 1; ; page++) {
    const { items, total } = await listBeaches({ page, pageSize: 100 });
    beaches.push(...items);
    if (items.length === 0 || beaches.length >= total) return beaches;
  }
}

export async function getBeach(id: string): Promise<Beach> {
  return parse(beachSchema, unwrap(await api(`/beaches/${id}`)));
}

export async function createBeach(draft: BeachDraft): Promise<Beach> {
  return parse(beachSchema, unwrap(await api('/beaches', { method: 'POST', body: draft })));
}

export async function updateBeach(id: string, draft: BeachDraft): Promise<Beach> {
  return parse(beachSchema, unwrap(await api(`/beaches/${id}`, { method: 'PATCH', body: draft })));
}

export async function deleteBeach(id: string): Promise<void> {
  await api(`/beaches/${id}`, { method: 'DELETE' });
}

export async function listWasteItems() {
  return parseList(wasteItemSchema, await api(`/waste-items${query({ page: 1, pageSize: 100 })}`));
}

// --- Dashboard (organizador/admin) ---

export async function getDashboard(): Promise<DashboardOverview> {
  return parse(dashboardSchema, unwrap(await api('/dashboards/overview')));
}
