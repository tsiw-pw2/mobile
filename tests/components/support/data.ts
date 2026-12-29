import type { Beach, CampaignDetails, CampaignListItem, MapPin, Profile, PublicCampaign, Registration } from '@/api/types';
import { TODAY } from './render';

export const volunteer: Profile = {
  id: 'u1', name: 'Inês Moura', email: 'ines@exemplo.pt', phone: null, avatarUrl: null, birthDate: '2000-05-04', role: 'volunteer', isAdmin: false, isOrganizer: false, isBlocked: false,
};
export const organizer: Profile = { ...volunteer, id: 'u2', name: 'Rui Costa', role: 'organizer', isOrganizer: true };
export const admin: Profile = { ...volunteer, id: 'u3', name: 'Marta Reis', role: 'admin', isAdmin: true };

export const beach = (changes: Partial<Beach> = {}): Beach => ({ id: 'p1', name: 'Praia de Matosinhos', municipality: 'Matosinhos', district: 'Porto', latitude: '41.177900', longitude: '-8.691700', ...changes });

export const publicCampaign = (changes: Partial<PublicCampaign> = {}): PublicCampaign => ({
  id: 'c1',
  title: 'Limpeza de março',
  description: 'Vamos limpar o areal.',
  meetingLocation: 'Junto à Anémona',
  meetingTime: '09:30',
  endTime: '12:30',
  whatToBring: ['Luvas', 'Água'],
  startDate: '2027-03-20',
  endDate: '2027-03-20',
  editStatus: 'aberta_inscricoes',
  vacancies: 40,
  hasStarted: false,
  registrationsCount: 28,
  organizerName: 'Mar Limpo',
  beaches: [{ ...beach(), parish: null }],
  ...changes,
});

const metrics = { beachesCount: 1, registrationsCount: 28, pendingRegistrationsCount: 0, commentsCount: 0, wasteCollectionsCount: 0, totalWasteUnits: 0, totalWasteWeightKg: 0, totalActualWeightKg: 0, totalImpactWeightKg: 0, attendedCount: 0, wasteByType: [] };

export function campaign({ kg = 0, attendance = null, ...changes }: Partial<CampaignDetails> & { kg?: number; attendance?: boolean | null } = {}): CampaignDetails {
  const { registrationsCount: _count, organizerName: _organizer, ...shared } = publicCampaign();
  return {
    ...shared,
    districtCode: 'porto',
    status: 1,
    organizer: null,
    metrics: { ...metrics, totalImpactWeightKg: kg },
    viewerCanPostComment: false,
    viewerEnrollBlockReason: null,
    viewerRegistration: { id: 'r1', role: 0, status: 1, attendance },
    permissions: { manage: false, remove: false, registrations: false, comments: false, collections: false, recordWaste: false },
    ...changes,
  };
}

// A lista da API traz as datas em DD/MM/AAAA.
const listDate = (iso: string) => iso.split('-').reverse().join('/');

export const listItem = ({ startDate = '2027-03-20', endDate = startDate, ...changes }: Partial<CampaignListItem> = {}): CampaignListItem => ({
  id: 'c1', title: 'Limpeza de março', municipality: 'Matosinhos', beach: 'Praia de Matosinhos', statusKey: 'aberta_inscricoes', ...changes, startDate: listDate(startDate), endDate: listDate(endDate),
});

export const listItemOf = (c: CampaignDetails) => listItem({ id: c.id, title: c.title, startDate: c.startDate, endDate: c.endDate, statusKey: c.editStatus });

export const pin = (changes: Partial<MapPin> = {}): MapPin => ({
  beachId: 'p1', beachName: 'Praia de Matosinhos', latitude: '41.1779', longitude: '-8.6917', municipality: 'Matosinhos', district: 'Porto', campaignId: 'c1', title: 'Limpeza de março', startDate: '2027-03-20', endDate: '2027-03-20', status: 'aberta_inscricoes', meetingTime: '09:30', meetingLocation: 'Junto à Anémona', vacancies: 40, registrationsCount: 28, hasStarted: false, campaignsCount: 1, otherCampaigns: [], ...changes,
});

export const registration = (changes: Partial<Registration> = {}): Registration => ({
  id: 'r7', role: 0, status: 1, attendance: null, user: { id: 'u7', name: 'Tomás Pinto', email: 'tomas@exemplo.pt', phone: '912345678' }, ...changes,
});

export const page = <T,>(items: T[]) => ({ items, page: 1, pageSize: 50, total: items.length });

export const today = (changes: Parameters<typeof campaign>[0] = {}) => campaign({ startDate: TODAY, endDate: TODAY, meetingTime: '11:00', endTime: '13:00', ...changes });
