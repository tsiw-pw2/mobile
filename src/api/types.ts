// Formatos de dados devolvidos pela API Mariva (tsiw-pw2/api).

export type Paginated<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
};

export type Role = 'admin' | 'organizer' | 'volunteer';

export type Profile = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  birthDate: string | null;
  // Grupo ou entidade de quem organiza.
  entityName?: string | null;
  entityMunicipality?: string | null;
  entityEmail?: string | null;
  role?: Role;
  isAdmin: boolean;
  isOrganizer: boolean;
  isBlocked: boolean;
  createdAt?: string;
};

export type CampaignPhoto = { id: string; url: string; createdAt: string };

export type CampaignStatusKey =
  | 'planeada'
  | 'aberta_inscricoes'
  | 'encerrada_inscricoes'
  | 'em_progresso'
  | 'concluida'
  | 'cancelada';

export type CampaignListItem = {
  id: string;
  title: string;
  municipality: string;
  beach: string;
  startDate: string;
  endDate: string;
  statusKey?: CampaignStatusKey;
  districtCode?: string | null;
  organizerId?: string | null;
};

export type CampaignBeach = {
  id: string;
  name: string;
  latitude: string;
  longitude: string;
  district: string | null;
  municipality: string | null;
  parish: string | null;
};

export type WasteByTypeRow = {
  typeName: string;
  units: number;
  weightKg: number;
};

export type CampaignMetrics = {
  beachesCount: number;
  registrationsCount: number;
  pendingRegistrationsCount: number;
  commentsCount: number;
  wasteCollectionsCount: number;
  totalWasteUnits: number;
  totalWasteWeightKg: number;
  totalActualWeightKg: number;
  totalImpactWeightKg: number;
  attendedCount: number;
  wasteByType: WasteByTypeRow[];
};

export type ViewerRegistration = {
  id: string;
  role: number;
  status: number;
  attendance: boolean | null;
};

// O que o utilizador atual pode ver e fazer na campanha, segundo os `links` da API.
export type CampaignPermissions = {
  manage: boolean; // editar, moderar comentários e validar presenças
  remove: boolean;
  registrations: boolean;
  comments: boolean;
  collections: boolean;
  recordWaste: boolean; // registar pesos agora: quem gere, ou quem tem a inscrição confirmada
};

export type CampaignDetails = {
  id: string;
  title: string;
  description: string | null;
  meetingLocation: string;
  meetingTime: string | null;
  endTime: string | null;
  whatToBring: string[];
  startDate: string;
  endDate: string;
  districtCode: string | null;
  status: number;
  editStatus: CampaignStatusKey;
  // null = sem limite
  vacancies: number | null;
  hasStarted: boolean;
  // O email só vem para o próprio organizador e para administradores.
  organizer: { id: string; name: string; entityName?: string | null; entityEmail?: string | null; email?: string } | null;
  beaches: CampaignBeach[];
  metrics: CampaignMetrics;
  viewerCanPostComment: boolean;
  // Código do motivo pelo qual o utilizador não se pode inscrever; null se puder.
  viewerEnrollBlockReason: string | null;
  viewerRegistration: ViewerRegistration | null;
  permissions: CampaignPermissions;
};

export type Registration = {
  id: string;
  role: number;
  status: number;
  attendance: boolean | null;
  createdAt?: string;
  user?: { id: string; name: string; email: string; phone: string | null } | null;
};

export type Comment = {
  id: string;
  body: string;
  createdAt: string;
  user: { id: string; name: string } | null;
  isVisible?: boolean;
};

export type WasteCollection = {
  id: string;
  unitQuantity: number;
  actualWeightKg: string | null;
  estimatedWeightKg: string | null;
  createdAt: string;
  beach: { id: string; name: string } | null;
  waste: { id: string; name: string } | null;
  recordedBy: { id: string; name: string } | null;
};

export type Beach = {
  id: string;
  name: string;
  municipality: string;
  district: string;
  latitude: string;
  longitude: string;
};

export type BeachDraft = {
  name: string;
  municipality: string;
  district: string;
  latitude: number;
  longitude: number;
};

// Recolha guardada no telemóvel até a API a receber.
export type PendingCollection = {
  // Segue no pedido, para o servidor reconhecer um reenvio.
  id: string;
  userId: string;
  campaignId: string;
  campaignTitle: string;
  beachId: string;
  beachName: string;
  wasteId: string;
  wasteName: string;
  unitQuantity: number;
  actualWeightKg: number;
  createdAt: string;
  // Motivo da recusa; null enquanto espera pela ligação.
  error: string | null;
};

export type WasteItem = {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  unit: string;
  averageWeightGrams: number | null;
};

export type MapBeach = {
  beachId: string;
  beachName: string;
  latitude: string;
  longitude: string;
  municipality: string | null;
  district: string | null;
};

// Praia com campanha ativa.
export type MapPin = MapBeach & {
  campaignId: string;
  title: string;
  startDate: string;
  endDate: string;
  status: CampaignStatusKey;
  meetingTime: string | null;
  meetingLocation: string;
  vacancies: number | null;
  registrationsCount: number;
  hasStarted: boolean;
  campaignsCount: number;
  otherCampaigns: { campaignId: string; title: string; startDate: string; meetingTime: string | null }[];
};

// Detalhe que se vê sem ter conta.
export type PublicCampaign = Pick<
  CampaignDetails,
  | 'id'
  | 'title'
  | 'description'
  | 'meetingLocation'
  | 'meetingTime'
  | 'endTime'
  | 'whatToBring'
  | 'startDate'
  | 'endDate'
  | 'editStatus'
  | 'vacancies'
  | 'hasStarted'
  | 'beaches'
> & { registrationsCount: number; organizerName: string | null };

export type PublicMap = { pins: MapPin[]; beaches: MapBeach[] };

export type Impact = {
  campaignsCount: number;
  beachesCount: number;
  totalImpactWeightKg: number;
  wasteByType: CampaignMetrics['wasteByType'];
};

// Uma inscrição do próprio utilizador, com a campanha a que pertence.
export type HistoryItem = {
  id: string;
  status: number;
  attendance: boolean | null;
  campaign: { id: string; title: string; startDate: string; endDate: string; statusKey: CampaignStatusKey };
};

export type KeyValueRow = { label: string; value: string };

export type DashboardOverview = {
  metrics: { campaignCount: number; beachCount: number; userCount: number };
  cleaningStatsRows: KeyValueRow[];
  wasteByTypeRows: KeyValueRow[];
  monthlyTrend: { month: string; weightKg: number; units: number }[];
  topBeaches: { beachId: string; name: string; collectionsCount: number; weightKg: number }[];
  nextCampaignRows: KeyValueRow[];
  nextCampaignId: string | null;
};

// --- Pedidos para organizar ---

export type OrganizerRequest = {
  id: string;
  groupName: string;
  municipality: string;
  reason: string;
  status: 'pending' | 'approved' | 'refused';
  createdAt: string;
};

export type AdminOrganizerRequest = OrganizerRequest & {
  user: { id: string; name: string; email: string; createdAt: string; campaignsCount: number; beachesCount: number };
};

// --- Administração ---

type AttentionCampaign = { id: string; title: string; startDate: string };

// O que está à espera do administrador, e os totais da Mariva.
export type Attention = {
  organizerRequests: { total: number; groupNames: string[] };
  withoutWaste: AttentionCampaign[];
  full: AttentionCampaign[];
  totals: { campaignCount: number; beachCount: number; userCount: number; totalImpactWeightKg: number; wasteByType: WasteByTypeRow[] };
};

export type UserRow = {
  id: string;
  name: string;
  email: string;
  role: Role;
  isBlocked: boolean;
  blockedReason: string | null;
  blockedAt: string | null;
  attendedCount: number;
  hasPendingRequest: boolean;
};

export type UserDetails = Omit<UserRow, 'attendedCount' | 'hasPendingRequest'> & {
  metrics: { attendedCount: number; missedCount: number; attendedBeachesCount: number; organizedCampaignsCount: number };
};

export type UserCampaign = { id: string; title: string; startDate: string };
