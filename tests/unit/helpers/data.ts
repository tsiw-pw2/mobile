import type { CampaignDetails, CampaignListItem, MapBeach, PendingCollection, Profile } from '@/api/types';

// Dados de exemplo no formato da API. Cada teste muda só o que lhe interessa.

export const profile = (changes: Partial<Profile> = {}): Profile => ({
  id: 'u1',
  name: 'Ana Silva',
  email: 'ana@demo.pt',
  phone: null,
  avatarUrl: null,
  birthDate: '1998-05-10',
  isAdmin: false,
  isOrganizer: false,
  isBlocked: false,
  ...changes,
});

const metrics: CampaignDetails['metrics'] = {
  beachesCount: 1,
  registrationsCount: 3,
  pendingRegistrationsCount: 0,
  commentsCount: 0,
  wasteCollectionsCount: 0,
  totalWasteUnits: 0,
  totalWasteWeightKg: 0,
  totalActualWeightKg: 0,
  totalImpactWeightKg: 0,
  attendedCount: 0,
  wasteByType: [],
};

export const campaign = ({ impactKg = 0, ...changes }: Partial<CampaignDetails> & { impactKg?: number } = {}): CampaignDetails => ({
  id: 'c1',
  title: 'Limpeza de março',
  description: 'Traz amigos.',
  meetingLocation: 'Bar da praia',
  meetingTime: '09:30:00',
  endTime: '12:30:00',
  whatToBring: ['Luvas', 'Água'],
  startDate: '2027-03-20',
  endDate: '2027-03-20',
  districtCode: 'porto',
  status: 1,
  editStatus: 'aberta_inscricoes',
  vacancies: 20,
  hasStarted: false,
  organizer: { id: 'o1', name: 'Rui Costa' },
  beaches: [
    { id: 'b1', name: 'Praia de Matosinhos', latitude: '41.177', longitude: '-8.692', district: 'Porto', municipality: 'Matosinhos', parish: null },
  ],
  metrics: { ...metrics, totalImpactWeightKg: impactKg },
  viewerCanPostComment: false,
  viewerEnrollBlockReason: null,
  viewerRegistration: { id: 'r1', role: 0, status: 1, attendance: null },
  permissions: { manage: false, remove: false, registrations: false, comments: false, collections: false, recordWaste: false },
  ...changes,
});

// O mesmo detalhe como a API o envia: sem permissões e com os links do que é permitido.
export const campaignBody = (changes: Partial<CampaignDetails> = {}, links: Record<string, unknown> = {}) => {
  const { permissions: _permissions, ...body } = campaign(changes);
  return { ...body, links };
};

export const listItem = (changes: Partial<CampaignListItem> = {}): CampaignListItem => ({
  id: 'c1',
  title: 'Limpeza de março',
  municipality: 'Matosinhos',
  beach: 'Praia de Matosinhos',
  startDate: '20/03/2027',
  endDate: '20/03/2027',
  statusKey: 'aberta_inscricoes',
  ...changes,
});

export const mapBeach = (beachId: string, latitude: number, longitude: number): MapBeach => ({
  beachId,
  beachName: `Praia ${beachId}`,
  latitude: String(latitude),
  longitude: String(longitude),
  municipality: null,
  district: null,
});

export const pendingItem = (changes: Partial<PendingCollection> = {}): PendingCollection => ({
  id: 'p1',
  userId: 'u1',
  campaignId: 'c1',
  campaignTitle: 'Limpeza de março',
  beachId: 'b1',
  beachName: 'Praia de Matosinhos',
  wasteId: 'w1',
  wasteName: 'Plástico',
  unitQuantity: 1,
  actualWeightKg: 2.5,
  createdAt: '2027-03-20T10:00:00.000Z',
  error: null,
  ...changes,
});
