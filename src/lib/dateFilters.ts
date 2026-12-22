import { addDays, addMonths, endOfMonth, format, isSunday, isWeekend, nextSaturday, nextSunday, startOfMonth } from 'date-fns';

// Intervalos para filtrar campanhas pela data de início.
export const DATE_FILTERS = [
  { key: 'week', label: 'Próximos 7 dias' },
  { key: 'weekend', label: 'Este fim de semana' },
  { key: 'month', label: 'Este mês' },
  { key: 'nextMonth', label: 'Próximo mês' },
  { key: 'past', label: 'Já começaram' },
] as const;

export type DateFilterKey = (typeof DATE_FILTERS)[number]['key'];

const iso = (date: Date) => format(date, 'yyyy-MM-dd');

export function dateFilterRange(key: DateFilterKey, today = new Date()): { from?: string; to?: string } {
  switch (key) {
    case 'week':
      return { from: iso(today), to: iso(addDays(today, 7)) };
    case 'weekend':
      return {
        from: iso(isWeekend(today) ? today : nextSaturday(today)),
        to: iso(isSunday(today) ? today : nextSunday(today)),
      };
    case 'month':
      return { from: iso(startOfMonth(today)), to: iso(endOfMonth(today)) };
    case 'nextMonth': {
      const next = addMonths(startOfMonth(today), 1);
      return { from: iso(next), to: iso(endOfMonth(next)) };
    }
    case 'past':
      return { to: iso(today) };
  }
}
