import * as s from '@/api/schemas';
import { campaignBody, listItem, profile } from './helpers/data';

describe('respostas da API', () => {
  it('converte em números os totais que a base de dados devolve como texto', () => {
    const impact = { campaignsCount: '3', beachesCount: 2, totalImpactWeightKg: '84.250', wasteByType: [{ typeName: 'Plástico', units: '40', weightKg: '12.5' }] };
    expect(s.impactSchema.parse(impact)).toEqual({
      campaignsCount: 3,
      beachesCount: 2,
      totalImpactWeightKg: 84.25,
      wasteByType: [{ typeName: 'Plástico', units: 40, weightKg: 12.5 }],
    });
  });

  it('recusa um total em falta ou que não é um número', () => {
    const impact = { campaignsCount: 3, beachesCount: 2, totalImpactWeightKg: 1, wasteByType: [] };
    expect(s.impactSchema.safeParse({ ...impact, totalImpactWeightKg: 'muito' }).success).toBe(false);
    expect(s.impactSchema.safeParse({ ...impact, totalImpactWeightKg: undefined }).success).toBe(false);
  });

  it('um resíduo sem peso médio fica sem peso, e não com zero', () => {
    const item = { id: 'w1', name: 'Redes', categoryId: 'k1', categoryName: 'Redes de pesca', unit: 'un', averageWeightGrams: null };
    expect(s.wasteItemSchema.parse(item).averageWeightGrams).toBeNull();
    expect(s.wasteItemSchema.parse({ ...item, averageWeightGrams: '15.5' }).averageWeightGrams).toBe(15.5);
  });

  it('uma campanha sem limite de vagas e sem horas é válida', () => {
    const details = s.campaignDetailsSchema.parse(campaignBody({ vacancies: null, meetingTime: null, endTime: null, organizer: null, viewerRegistration: null }));
    expect(details).toMatchObject({ vacancies: null, meetingTime: null, organizer: null });
  });

  it('recusa estados e papéis que a app não conhece', () => {
    expect(s.campaignListItemSchema.safeParse({ ...listItem(), statusKey: 'arquivada' }).success).toBe(false);
    expect(s.profileSchema.safeParse({ ...profile(), role: 'root' }).success).toBe(false);
  });

  it('deita fora campos que a app não usa', () => {
    expect(s.profileSchema.parse({ ...profile(), passwordHash: 'x' })).not.toHaveProperty('passwordHash');
  });

  it('uma inscrição sem o campo da presença fica por marcar', () => {
    expect(s.registrationSchema.parse({ id: 'r1', role: 0, status: 0 }).attendance).toBeNull();
    expect(s.registrationSchema.parse({ id: 'r1', role: 0, status: 1, attendance: false }).attendance).toBe(false);
  });

  it('um comentário de uma conta apagada não tem autor', () => {
    expect(s.commentSchema.parse({ id: 'k1', body: 'Olá', createdAt: '2027-03-20T10:00:00Z', user: null }).user).toBeNull();
  });
});
