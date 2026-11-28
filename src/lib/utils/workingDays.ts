import type { DayOfWeek } from '@/lib/types/api';

export const DEFAULT_WORKING_DAYS: DayOfWeek[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
];

export const WEEKDAY_CHIPS: {
  day: DayOfWeek;
  jsDay: number;
  letterPt: string;
  letterEn: string;
  shortPt: string;
  shortEn: string;
  fullPt: string;
  fullEn: string;
}[] = [
  { day: 'SUNDAY', jsDay: 0, letterPt: 'D', letterEn: 'S', shortPt: 'Dom', shortEn: 'Sun', fullPt: 'Domingo', fullEn: 'Sunday' },
  { day: 'MONDAY', jsDay: 1, letterPt: 'S', letterEn: 'M', shortPt: 'Seg', shortEn: 'Mon', fullPt: 'Segunda-feira', fullEn: 'Monday' },
  { day: 'TUESDAY', jsDay: 2, letterPt: 'T', letterEn: 'T', shortPt: 'Ter', shortEn: 'Tue', fullPt: 'Terça-feira', fullEn: 'Tuesday' },
  { day: 'WEDNESDAY', jsDay: 3, letterPt: 'Q', letterEn: 'W', shortPt: 'Qua', shortEn: 'Wed', fullPt: 'Quarta-feira', fullEn: 'Wednesday' },
  { day: 'THURSDAY', jsDay: 4, letterPt: 'Q', letterEn: 'T', shortPt: 'Qui', shortEn: 'Thu', fullPt: 'Quinta-feira', fullEn: 'Thursday' },
  { day: 'FRIDAY', jsDay: 5, letterPt: 'S', letterEn: 'F', shortPt: 'Sex', shortEn: 'Fri', fullPt: 'Sexta-feira', fullEn: 'Friday' },
  { day: 'SATURDAY', jsDay: 6, letterPt: 'S', letterEn: 'S', shortPt: 'Sáb', shortEn: 'Sat', fullPt: 'Sábado', fullEn: 'Saturday' },
];

const JS_DAY_TO_ENUM: DayOfWeek[] = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

export function formatLocalIsoDate(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function addWorkingDaysIso(
  workingDaysToAdd: number,
  workingDays?: DayOfWeek[] | null,
  fromDate: Date = new Date()
): string {
  const allowed = new Set<DayOfWeek>(
    workingDays && workingDays.length > 0 ? workingDays : DEFAULT_WORKING_DAYS
  );
  const cursor = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  let remaining = Math.max(0, workingDaysToAdd);
  while (remaining > 0) {
    cursor.setDate(cursor.getDate() + 1);
    if (allowed.has(JS_DAY_TO_ENUM[cursor.getDay()])) {
      remaining--;
    }
  }
  return formatLocalIsoDate(cursor);
}

export function formatWorkingDaysSummary(
  workingDays: DayOfWeek[],
  locale: 'pt-BR' | 'en'
): string {
  const selected = new Set<DayOfWeek>(workingDays);
  if (selected.size === 7) {
    return locale === 'en' ? 'Every day (7 days/week)' : 'Todos os dias (7 dias/semana)';
  }
  const hasMonFri =
    selected.has('MONDAY') &&
    selected.has('TUESDAY') &&
    selected.has('WEDNESDAY') &&
    selected.has('THURSDAY') &&
    selected.has('FRIDAY');

  if (selected.size === 5 && hasMonFri) {
    return locale === 'en' ? 'Mon–Fri (5 days/week)' : 'Seg–Sex (5 dias/semana)';
  }
  if (selected.size === 6 && hasMonFri && selected.has('SATURDAY')) {
    return locale === 'en' ? 'Mon–Sat (6 days/week)' : 'Seg–Sáb (6 dias/semana)';
  }
  const labels = WEEKDAY_CHIPS.filter((c) => selected.has(c.day)).map((c) =>
    locale === 'en' ? c.shortEn : c.shortPt
  );
  return labels.join(', ');
}
