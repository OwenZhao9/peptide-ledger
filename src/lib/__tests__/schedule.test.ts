import { describe, expect, it } from 'vitest';
import { buildNextOccurrence, intervalDaysFor } from '../useLedger';
import { createVial } from '../vials';
import type { ScheduledDose } from '../../types';

const base: ScheduledDose = {
  id: 'sch-1',
  vialId: 'v1',
  peptideName: 'BPC-157',
  shortCode: 'BPC',
  color: '#0D9488',
  timeLabel: '08:00 AM',
  countdownText: 'Scheduled · Weekly',
  frequency: 'Weekly',
  doseAmount: 250,
  doseUnit: 'mcg',
  drawUnits: 10,
  drawMl: 0.1,
  syringeId: 'u100_1ml',
  status: 'upcoming',
};

describe('recurring schedules', () => {
  it('maps frequency labels to day intervals', () => {
    expect(intervalDaysFor('Daily')).toBe(1);
    expect(intervalDaysFor('Every 2d')).toBe(2);
    expect(intervalDaysFor('Every 3d')).toBe(3);
    expect(intervalDaysFor('Weekly')).toBe(7);
  });

  it('builds the next occurrence across a month boundary', () => {
    const next = buildNextOccurrence(base, new Date(2026, 11, 27, 10, 0, 0));
    expect(next).not.toBeNull();
    expect(next?.dueDate).toBe('2027-01-03');
    expect(next?.status).toBe('upcoming');
    expect(next?.id.endsWith('-next')).toBe(true);
  });

  it('returns null for one-off items and already resolved items', () => {
    const oneOff = { ...base, frequency: undefined };
    expect(buildNextOccurrence(oneOff, new Date())).toBeNull();
    const done = { ...base, status: 'logged' as const };
    expect(buildNextOccurrence(done, new Date())).toBeNull();
  });
});

describe('createVial', () => {
  it('never invents lot numbers, expiry dates or default doses', () => {
    const v = createVial({ name: 'GHK-Cu', totalMg: 50, waterMl: 2 });
    expect(v.lotNumber).toBe('');
    expect(v.expDate).toBe('');
    expect(v.defaultDoseAmount).toBe(0);
    expect(v.coaVerified).toBe(false);
    expect(v.remainingMg).toBe(50);
    expect(v.shortCode).toBe('GHK');
  });

  it('keeps user-supplied lot and expiry values', () => {
    const v = createVial({
      name: 'TB-500',
      totalMg: 5,
      waterMl: 2,
      lotNumber: ' LOT-1 ',
      expDate: ' 2027-12 ',
    });
    expect(v.lotNumber).toBe('LOT-1');
    expect(v.expDate).toBe('2027-12');
  });
});
