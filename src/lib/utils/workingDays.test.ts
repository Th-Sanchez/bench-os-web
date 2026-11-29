import { describe, expect, it } from 'vitest';
import { addWorkingDaysIso, formatWorkingDaysSummary } from './workingDays';

describe('workingDays utilities', () => {
  it('skips weekend days when calculating Mon-Fri turnaround', () => {
    // 2026-11-27 is Friday
    const friday = new Date(2026, 10, 27);
    expect(
      addWorkingDaysIso(3, ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'], friday)
    ).toBe('2026-12-02');
  });

  it('skips Sunday when shop works Mon-Sat', () => {
    // 2026-11-28 is Saturday
    const saturday = new Date(2026, 10, 28);
    expect(
      addWorkingDaysIso(
        2,
        ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
        saturday
      )
    ).toBe('2026-12-01');
  });

  it('formats friendly summaries in pt-BR and en', () => {
    expect(
      formatWorkingDaysSummary(['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'], 'pt-BR')
    ).toBe('Seg–Sex (5 dias/semana)');
    expect(
      formatWorkingDaysSummary(
        ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
        'pt-BR'
      )
    ).toBe('Seg–Sáb (6 dias/semana)');
    expect(formatWorkingDaysSummary(['MONDAY', 'WEDNESDAY', 'FRIDAY'], 'en')).toBe('Mon, Wed, Fri');
  });
});
