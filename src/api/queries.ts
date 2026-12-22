import {
  infiniteQueryOptions,
  queryOptions,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { sortForPresence } from '@/lib/presence';
import { listPending, removePending } from '@/lib/offlineStore';
import { sendPending, submitCollection } from './pending';
import * as services from './services';
import type { CampaignChanges, CampaignScope } from './services';
import type { BeachDraft, CampaignDetails, CampaignStatusKey, Paginated } from './types';

// Todos os pedidos dos ecrãs passam por aqui. As chaves são hierárquicas: invalidar `campaigns`
// atualiza listas, detalhe, separadores e mapa.

export const keys = {
  profile: ['profile'] as const,
  campaigns: ['campaigns'] as const,
  publicMap: ['campaigns', 'map'] as const,
  participating: ['campaigns', 'participating'] as const,
  campaign: (id: string) => ['campaigns', 'detail', id] as const,
  beaches: ['beaches'] as const,
  beach: (id: string) => ['beaches', 'detail', id] as const,
  wasteItems: ['waste-items'] as const,
  dashboard: ['dashboard'] as const,
  pending: ['pending'] as const,
};

// Apagar o que pertence à conta que estava aberta. O mapa é público e pode estar no ecrã, por isso fica;
// o perfil também, porque pode ser o pedido que descobriu que a sessão acabou.
export function clearAccountData(client: QueryClient) {
  client.removeQueries({
    predicate: ({ queryKey }) => queryKey[0] !== keys.profile[0] && queryKey[1] !== keys.publicMap[1],
  });
}

// --- Listas paginadas ---

function pagedOptions<T extends { id: string }>(
  queryKey: readonly unknown[],
  fetchPage: (page: number) => Promise<Paginated<T>>,
) {
  return infiniteQueryOptions({
    queryKey,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last: Paginated<T>) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
    select: (data) => {
      // Se entrar um item novo entre duas páginas, a API pode repetir o último: fica só o primeiro.
      const unique = new Map<string, T>();
      for (const page of data.pages) for (const item of page.items) if (!unique.has(item.id)) unique.set(item.id, item);
      return { items: [...unique.values()], total: data.pages[data.pages.length - 1]?.total ?? 0 };
    },
  });
}

export type CampaignFilters = {
  q?: string;
  status?: CampaignStatusKey;
  scope: CampaignScope;
  district?: string;
  beach?: string;
  from?: string;
  to?: string;
};

export function useCampaigns({ status, ...filters }: CampaignFilters) {
  return useInfiniteQuery(
    pagedOptions([...keys.campaigns, 'list', { status, ...filters }], (page) =>
      services.listCampaigns({ page, status: status ? [status] : undefined, ...filters }),
    ),
  );
}

export function useBeaches(q?: string) {
  return useInfiniteQuery(pagedOptions([...keys.beaches, 'list', { q }], (page) => services.listBeaches({ page, q })));
}

export function useRegistrations(campaignId: string) {
  return useInfiniteQuery(
    pagedOptions([...keys.campaign(campaignId), 'registrations'], (page) => services.listRegistrations(campaignId, page)),
  );
}

export function useComments(campaignId: string) {
  return useInfiniteQuery(
    pagedOptions([...keys.campaign(campaignId), 'comments'], (page) => services.listComments(campaignId, page)),
  );
}

export function useWasteCollections(campaignId: string) {
  return useInfiniteQuery(
    pagedOptions([...keys.campaign(campaignId), 'collections'], (page) =>
      services.listWasteCollections(campaignId, page),
    ),
  );
}

// --- Consultas simples ---

export function useCampaign(id: string, options: { refetchInterval?: (c: CampaignDetails | undefined) => number | false } = {}) {
  const { refetchInterval } = options;
  return useQuery({
    queryKey: keys.campaign(id),
    queryFn: () => services.getCampaign(id),
    refetchInterval: refetchInterval ? (query) => refetchInterval(query.state.data) : false,
  });
}

// Campanhas em que o utilizador está inscrito, para escolher o QR de presença.
const participatingOptions = queryOptions({
  queryKey: keys.participating,
  queryFn: () => services.listCampaigns({ page: 1, pageSize: 50, scope: 'participating' }),
});

export function useParticipatingCampaigns() {
  return useQuery(participatingOptions);
}

const PRESENCE_READY_COUNT = 5;
const PRESENCE_READY_STALE_MS = 5 * 60 * 1000;

// Ter já no telemóvel o QR das inscrições mais próximas, para abrir na praia sem rede.
// Sem ligação não faz nada: fica o que já estava guardado.
export async function preparePresence(client: QueryClient): Promise<void> {
  try {
    const { items } = await client.fetchQuery({ ...participatingOptions, staleTime: PRESENCE_READY_STALE_MS, retry: false });
    await Promise.all(
      sortForPresence(items)
        .slice(0, PRESENCE_READY_COUNT)
        .map(({ id }) =>
          client.prefetchQuery({
            queryKey: keys.campaign(id),
            queryFn: () => services.getCampaign(id),
            staleTime: PRESENCE_READY_STALE_MS,
            retry: false,
          }),
        ),
    );
  } catch {
    // Tenta outra vez na próxima abertura ou inscrição.
  }
}

// Dependem das inscrições e das recolhas, por isso atualizam com as campanhas.
export function useMyImpact() {
  return useQuery({ queryKey: [...keys.campaigns, 'impact'], queryFn: services.getMyImpact });
}

export function useMyRegistrations() {
  return useInfiniteQuery(pagedOptions([...keys.campaigns, 'history'], services.listMyRegistrations));
}

export function usePublicMap() {
  return useQuery({ queryKey: keys.publicMap, queryFn: services.getPublicMap });
}

// Catálogo completo de praias, para os formulários.
export function useAllBeaches() {
  return useQuery({
    queryKey: [...keys.beaches, 'all'],
    queryFn: services.listAllBeaches,
  });
}

export function useBeach(id: string) {
  return useQuery({ queryKey: keys.beach(id), queryFn: () => services.getBeach(id) });
}

export function useWasteItems({ enabled = true } = {}) {
  return useQuery({ queryKey: keys.wasteItems, queryFn: services.listWasteItems, enabled });
}

export function useDashboard() {
  return useQuery({ queryKey: keys.dashboard, queryFn: services.getDashboard });
}

// Recolhas desta conta ainda guardadas no telemóvel.
export function usePendingCollections(userId: string) {
  return useQuery({ queryKey: [...keys.pending, userId], queryFn: () => listPending(userId) });
}

// --- Alterações ---

// Espera pela atualização do que está no ecrã, para o resultado só aparecer com os dados já certos.
async function refreshCampaigns(client: QueryClient) {
  await Promise.all([
    client.invalidateQueries({ queryKey: keys.campaigns }),
    client.invalidateQueries({ queryKey: keys.dashboard }),
  ]);
}

function useCampaignMutation<TVars, TData>(mutationFn: (vars: TVars) => Promise<TData>) {
  const client = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => refreshCampaigns(client) });
}

export const useUpdateProfile = () => useMutation({ mutationFn: services.updateProfile });

export const useChangePassword = () =>
  useMutation({
    mutationFn: (v: { currentPassword: string; newPassword: string }) =>
      services.changePassword(v.currentPassword, v.newPassword),
  });

export const useCreateCampaign = () => useCampaignMutation(services.createCampaign);

export const useUpdateCampaign = () =>
  useCampaignMutation((v: { campaign: CampaignDetails; changes: CampaignChanges }) =>
    services.updateCampaign(v.campaign, v.changes),
  );

export function useDeleteCampaign() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: services.deleteCampaign,
    // O detalhe ainda está aberto: atualizá-lo daria "não encontrada" antes de o ecrã fechar.
    onSuccess: (_data, id) =>
      Promise.all([
        client.invalidateQueries({
          queryKey: keys.campaigns,
          predicate: (query) => !(query.queryKey[1] === 'detail' && query.queryKey[2] === id),
        }),
        client.invalidateQueries({ queryKey: keys.dashboard }),
      ]),
  });
}

export function useEnroll() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: services.enroll,
    onSuccess: async () => {
      await refreshCampaigns(client);
      void preparePresence(client);
    },
  });
}

export const usePatchRegistration = () =>
  useCampaignMutation(
    (v: { campaignId: string; registrationId: string; body: { status?: number; attendance?: boolean | null } }) =>
      services.patchRegistration(v.campaignId, v.registrationId, v.body),
  );

export const usePostComment = () =>
  useCampaignMutation((v: { campaignId: string; body: string }) => services.postComment(v.campaignId, v.body));

export const useSetCommentVisibility = () =>
  useCampaignMutation((v: { campaignId: string; commentId: string; isVisible: boolean }) =>
    services.setCommentVisibility(v.campaignId, v.commentId, v.isVisible),
  );

// Sem ligação, a recolha fica guardada e o resultado é 'pending'.
export function useCreateWasteCollection() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: submitCollection,
    onSuccess: (result) =>
      Promise.all([
        client.invalidateQueries({ queryKey: keys.pending }),
        result === 'sent' ? refreshCampaigns(client) : null,
      ]),
  });
}

export function useSendPending(userId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (retryFailed: boolean) => sendPending(userId, retryFailed),
    onSuccess: (sent) =>
      Promise.all([
        client.invalidateQueries({ queryKey: keys.pending }),
        sent > 0 ? refreshCampaigns(client) : null,
      ]),
  });
}

export function useDiscardPending() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: removePending,
    onSuccess: () => client.invalidateQueries({ queryKey: keys.pending }),
  });
}

export const useDeleteWasteCollection = () =>
  useCampaignMutation((v: { campaignId: string; collectionId: string }) =>
    services.deleteWasteCollection(v.campaignId, v.collectionId),
  );

// O nome da praia aparece também nas campanhas, no mapa e no painel.
function useBeachMutation<TVars, TData>(mutationFn: (vars: TVars) => Promise<TData>, deletedId?: (vars: TVars) => string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (_data, vars) => {
      const gone = deletedId?.(vars);
      return Promise.all([
        client.invalidateQueries({
          queryKey: keys.beaches,
          // Como nas campanhas: não voltar a pedir o detalhe do que acabou de ser eliminado.
          predicate: (query) => !(gone && query.queryKey[1] === 'detail' && query.queryKey[2] === gone),
        }),
        refreshCampaigns(client),
      ]);
    },
  });
}

export const useCreateBeach = () => useBeachMutation(services.createBeach);

export const useUpdateBeach = () =>
  useBeachMutation((v: { id: string; draft: BeachDraft }) => services.updateBeach(v.id, v.draft));

export const useDeleteBeach = () => useBeachMutation(services.deleteBeach, (id) => id);
