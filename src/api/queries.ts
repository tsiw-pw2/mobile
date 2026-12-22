import {
  infiniteQueryOptions,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import * as services from './services';
import type { CampaignScope } from './services';
import type { CampaignDetails, CampaignStatusKey, Paginated } from './types';

// Todos os pedidos dos ecrãs passam por aqui. As chaves são hierárquicas: invalidar `campaigns`
// atualiza listas, detalhe, separadores e mapa.

export const keys = {
  profile: ['profile'] as const,
  campaigns: ['campaigns'] as const,
  publicMap: ['campaigns', 'map'] as const,
  campaign: (id: string) => ['campaigns', 'detail', id] as const,
  beaches: ['beaches'] as const,
  wasteItems: ['waste-items'] as const,
  dashboard: ['dashboard'] as const,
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

export type CampaignFilters = { q?: string; status?: CampaignStatusKey; scope: CampaignScope };

export function useCampaigns({ q, status, scope }: CampaignFilters) {
  return useInfiniteQuery(
    pagedOptions([...keys.campaigns, 'list', { q, status, scope }], (page) =>
      services.listCampaigns({ page, q, status: status ? [status] : undefined, scope }),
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
export function useParticipatingCampaigns() {
  return useQuery({
    queryKey: [...keys.campaigns, 'participating'],
    queryFn: () => services.listCampaigns({ page: 1, pageSize: 50, scope: 'participating' }),
  });
}

export function usePublicMap() {
  return useQuery({ queryKey: keys.publicMap, queryFn: services.getPublicMap });
}

// Catálogo completo de praias, para os formulários.
export function useAllBeaches() {
  return useQuery({
    queryKey: [...keys.beaches, 'all'],
    queryFn: () => services.listBeaches({ page: 1, pageSize: 100 }),
  });
}

export function useWasteItems() {
  return useQuery({ queryKey: keys.wasteItems, queryFn: services.listWasteItems });
}

export function useDashboard() {
  return useQuery({ queryKey: keys.dashboard, queryFn: services.getDashboard });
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

export const useUpdateCampaignStatus = () =>
  useCampaignMutation((v: { campaign: CampaignDetails; status: CampaignStatusKey }) =>
    services.updateCampaignStatus(v.campaign, v.status),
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

export const useEnroll = () => useCampaignMutation(services.enroll);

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

export const useCreateWasteCollection = () =>
  useCampaignMutation(
    (v: { campaignId: string; body: Parameters<typeof services.createWasteCollection>[1] }) =>
      services.createWasteCollection(v.campaignId, v.body),
  );

export const useDeleteWasteCollection = () =>
  useCampaignMutation((v: { campaignId: string; collectionId: string }) =>
    services.deleteWasteCollection(v.campaignId, v.collectionId),
  );
