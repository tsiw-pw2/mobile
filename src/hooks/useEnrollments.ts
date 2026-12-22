import { useQueries } from '@tanstack/react-query';
import { format, subDays } from 'date-fns';
import { keys, useParticipatingCampaigns } from '@/api/queries';
import * as services from '@/api/services';
import type { CampaignDetails } from '@/api/types';
import { useAuth } from '@/context/AuthContext';
import { toIsoDay } from '@/lib/presence';

const RECENT_DAYS = 3;
const MAX_DETAILS = 8;

// As inscrições de agora: as próximas e as que acabaram há poucos dias, já com o detalhe.
export function useEnrollments() {
  const signedIn = useAuth().profile != null;
  const list = useParticipatingCampaigns({ enabled: signedIn }).data?.items ?? [];
  const since = format(subDays(new Date(), RECENT_DAYS), 'yyyy-MM-dd');
  const recent = list
    .filter((c) => toIsoDay(c.endDate) >= since)
    .sort((a, b) => toIsoDay(a.startDate).localeCompare(toIsoDay(b.startDate)));
  const active = recent.filter((c) => c.statusKey !== 'cancelada').slice(0, MAX_DETAILS);
  const details = useQueries({
    queries: active.map(({ id }) => ({ queryKey: keys.campaign(id), queryFn: () => services.getCampaign(id), staleTime: 60_000 })),
    combine: (results) => ({ ready: results.every((r) => r.data), items: results.map((r) => r.data).filter((c): c is CampaignDetails => c != null) }),
  });
  return { all: list, cancelled: recent.filter((c) => c.statusKey === 'cancelada'), details: details.items, ready: details.ready };
}
