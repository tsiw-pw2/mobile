import { z } from 'zod';
import type {
  AdminOrganizerRequest,
  Attention,
  Beach,
  CampaignDetails,
  CampaignListItem,
  CampaignPhoto,
  Comment,
  DashboardOverview,
  HistoryItem,
  Impact,
  OrganizerRequest,
  Profile,
  PublicCampaign,
  Registration,
  UserDetails,
  UserRow,
  WasteCollection,
  WasteItem,
} from './types';

// Validação das respostas da API. Os tipos em `types.ts` são a referência: se um esquema deixar de
// corresponder ao tipo, o TypeScript avisa. Campos que a app não usa são descartados.

const text = z.string();
const nullableText = z.string().nullable();
const amount = z.coerce.number();
const person = z.object({ id: text, name: text });

const campaignStatus = z.enum([
  'planeada',
  'aberta_inscricoes',
  'encerrada_inscricoes',
  'em_progresso',
  'concluida',
  'cancelada',
]);

export const profileSchema: z.ZodType<Profile> = z.object({
  id: text,
  name: text,
  email: text,
  phone: nullableText,
  avatarUrl: nullableText,
  birthDate: nullableText,
  entityName: nullableText.optional(),
  entityMunicipality: nullableText.optional(),
  entityEmail: nullableText.optional(),
  role: z.enum(['admin', 'organizer', 'volunteer']).optional(),
  isAdmin: z.boolean(),
  isOrganizer: z.boolean(),
  isBlocked: z.boolean(),
  createdAt: text.optional(),
});

const wasteByType = z.array(z.object({ typeName: text, units: amount, weightKg: amount }));

export const campaignListItemSchema: z.ZodType<CampaignListItem> = z.object({
  id: text,
  title: text,
  municipality: text,
  beach: text,
  startDate: text,
  endDate: text,
  statusKey: campaignStatus.optional(),
  districtCode: nullableText.optional(),
  organizerId: nullableText.optional(),
});

export const campaignPhotoSchema: z.ZodType<CampaignPhoto> = z.object({ id: text, url: text, createdAt: text });

const campaignBeaches = z.array(
  z.object({
    id: text,
    name: text,
    latitude: text,
    longitude: text,
    district: nullableText,
    municipality: nullableText,
    parish: nullableText,
  }),
);

export const publicCampaignSchema: z.ZodType<PublicCampaign> = z.object({
  id: text,
  title: text,
  description: nullableText,
  meetingLocation: text,
  meetingTime: nullableText,
  endTime: nullableText,
  whatToBring: z.array(text),
  startDate: text,
  endDate: text,
  editStatus: campaignStatus,
  vacancies: z.number().nullable(),
  registrationsCount: amount,
  hasStarted: z.boolean(),
  organizerName: nullableText,
  beaches: campaignBeaches,
});

export const campaignDetailsSchema: z.ZodType<Omit<CampaignDetails, 'permissions'>> = z.object({
  id: text,
  title: text,
  description: nullableText,
  meetingLocation: text,
  meetingTime: nullableText,
  endTime: nullableText,
  whatToBring: z.array(text),
  startDate: text,
  endDate: text,
  districtCode: nullableText,
  status: z.number(),
  editStatus: campaignStatus,
  vacancies: z.number().nullable(),
  hasStarted: z.boolean(),
  organizer: person.extend({ entityName: nullableText.optional(), entityEmail: nullableText.optional(), email: text.optional() }).nullable(),
  beaches: campaignBeaches,
  metrics: z.object({
    beachesCount: amount,
    registrationsCount: amount,
    pendingRegistrationsCount: amount,
    commentsCount: amount,
    wasteCollectionsCount: amount,
    totalWasteUnits: amount,
    totalWasteWeightKg: amount,
    totalActualWeightKg: amount,
    totalImpactWeightKg: amount,
    attendedCount: amount,
    wasteByType,
  }),
  viewerCanPostComment: z.boolean(),
  viewerEnrollBlockReason: nullableText,
  viewerRegistration: z
    .object({ id: text, role: z.number(), status: z.number(), attendance: z.boolean().nullable() })
    .nullable(),
});

export const registrationSchema: z.ZodType<Registration> = z.object({
  id: text,
  role: z.number(),
  status: z.number(),
  // A API omite a presença numa inscrição acabada de criar.
  attendance: z.boolean().nullish().transform((v) => v ?? null),
  createdAt: text.optional(),
  user: person.extend({ email: text, phone: nullableText }).nullish(),
});

export const commentSchema: z.ZodType<Comment> = z.object({
  id: text,
  body: text,
  createdAt: text,
  user: person.nullable(),
  isVisible: z.boolean().optional(),
});

export const wasteCollectionSchema: z.ZodType<WasteCollection> = z.object({
  id: text,
  unitQuantity: z.number(),
  actualWeightKg: nullableText,
  estimatedWeightKg: nullableText,
  createdAt: text,
  beach: person.nullable(),
  waste: person.nullable(),
  recordedBy: person.nullable(),
});

export const beachSchema: z.ZodType<Beach> = z.object({
  id: text,
  name: text,
  municipality: text,
  district: text,
  latitude: text,
  longitude: text,
});

export const wasteItemSchema: z.ZodType<WasteItem> = z.object({
  id: text,
  name: text,
  categoryId: text,
  categoryName: text,
  unit: text,
  averageWeightGrams: amount.nullable(),
});

const mapBeach = z.object({
  beachId: text,
  beachName: text,
  latitude: text,
  longitude: text,
  municipality: nullableText,
  district: nullableText,
});

export const publicMapSchema = z.object({
  items: z.array(
    mapBeach.extend({
      campaignId: text,
      title: text,
      startDate: text,
      endDate: text,
      status: campaignStatus,
      meetingTime: nullableText,
      meetingLocation: text,
      vacancies: z.number().nullable(),
      registrationsCount: amount,
      hasStarted: z.boolean(),
      campaignsCount: amount,
      otherCampaigns: z.array(z.object({ campaignId: text, title: text, startDate: text, meetingTime: nullableText })),
    }),
  ),
  beaches: z.array(mapBeach),
});

export const impactSchema: z.ZodType<Impact> = z.object({
  campaignsCount: amount,
  beachesCount: amount,
  totalImpactWeightKg: amount,
  wasteByType,
});

export const historyItemSchema: z.ZodType<HistoryItem> = z.object({
  id: text,
  status: z.number(),
  attendance: z.boolean().nullable(),
  campaign: z.object({ id: text, title: text, startDate: text, endDate: text, statusKey: campaignStatus }),
});

const keyValueRow = z.object({ label: text, value: text });

export const dashboardSchema: z.ZodType<DashboardOverview> = z.object({
  metrics: z.object({ campaignCount: amount, beachCount: amount, userCount: amount }),
  cleaningStatsRows: z.array(keyValueRow),
  wasteByTypeRows: z.array(keyValueRow),
  monthlyTrend: z.array(z.object({ month: text, weightKg: amount, units: amount })),
  topBeaches: z.array(z.object({ beachId: text, name: text, collectionsCount: amount, weightKg: amount })),
  nextCampaignRows: z.array(keyValueRow),
  nextCampaignId: nullableText,
});

const organizerRequest = z.object({
  id: text,
  groupName: text,
  municipality: text,
  reason: text,
  status: z.enum(['pending', 'approved', 'refused']),
  createdAt: text,
});

export const organizerRequestSchema: z.ZodType<OrganizerRequest> = organizerRequest;

export const adminOrganizerRequestSchema: z.ZodType<AdminOrganizerRequest> = organizerRequest.extend({
  user: person.extend({ email: text, createdAt: text, campaignsCount: amount, beachesCount: amount }),
});

const attentionCampaigns = z.array(z.object({ id: text, title: text, startDate: text }));

export const attentionSchema: z.ZodType<Attention> = z.object({
  organizerRequests: z.object({ total: amount, groupNames: z.array(text) }),
  withoutWaste: attentionCampaigns,
  full: attentionCampaigns,
  totals: z.object({ campaignCount: amount, beachCount: amount, userCount: amount, totalImpactWeightKg: amount, wasteByType }),
});

const userBase = person.extend({
  email: text,
  role: z.enum(['admin', 'organizer', 'volunteer']),
  isBlocked: z.boolean(),
  blockedReason: nullableText,
  blockedAt: nullableText,
});

export const userRowSchema: z.ZodType<UserRow> = userBase.extend({ attendedCount: amount, hasPendingRequest: z.boolean() });

export const userDetailsSchema: z.ZodType<UserDetails> = userBase.extend({
  metrics: z.object({ attendedCount: amount, missedCount: amount, attendedBeachesCount: amount, organizedCampaignsCount: amount }),
});

export const userCampaignSchema = z.object({ id: text, title: text, startDate: text });
