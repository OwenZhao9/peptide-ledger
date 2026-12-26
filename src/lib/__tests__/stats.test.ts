import { describe, expect, it } from 'vitest';
import { computeAdherence, computeCurrentStreak, getRecentDays } from '../stats';
import type { DoseLogEntry } from '../../types';

function log(id: string, date: Date, status: 'logged' | 'skipped' = 'logged'): DoseLogEntry {
  return {
    id,
    vialId: 'v',
    peptideName: 'BPC-157',
    doseAmount: 250,
    doseUnit: 'mcg',
    drawUnits: 10,
    drawMl: 0.1,
    timestamp: date.toISOString(),
    status,
  };
}

const NOW = new Date(2026, 11, 27, 10, 0, 0);

describe('getRecentDays', () => {
  it('returns one bucket per day, oldest first, ending today', () => {
    const logs = [
      log('a', new Date(2026, 11, 27, 8, 0)),
      log('b', new Date(2026, 11, 27, 9, 0)),
      log('c', new Date(2026, 11, 26, 9, 0), 'skipped'),
      log('old', new Date(2026, 10, 1, 9, 0)),
    ];
    const days = getRecentDays(logs, 3, NOW);
    expect(days).toHaveLength(3);
    expect(days.map((d) => d.key)).toEqual(['2026-12-25', '2026-12-26', '2026-12-27']);
    expect(days[0]).toMatchObject({ logged: 0, skipped: 0 });
    expect(days[1]).toMatchObject({ logged: 0, skipped: 1 });
    expect(days[2]).toMatchObject({ logged: 2, skipped: 0 });
  });
});

describe('computeCurrentStreak', () => {
  it('counts consecutive days with logged doses up to today', () => {
    const logs = [
      log('1', new Date(2026, 11, 27, 8, 0)),
      log('2', new Date(2026, 11, 26, 8, 0)),
      log('3', new Date(2026, 11, 25, 8, 0)),
    ];
    expect(computeCurrentStreak(logs, NOW)).toBe(3);
  });

  it('keeps the streak alive when today has not been logged yet', () => {
    const logs = [
      log('1', new Date(2026, 11, 26, 8, 0)),
      log('2', new Date(2026, 11, 25, 8, 0)),
    ];
    expect(computeCurrentStreak(logs, NOW)).toBe(2);
  });

  it('returns 0 for an empty history', () => {
    expect(computeCurrentStreak([], NOW)).toBe(0);
  });
});

describe('computeAdherence', () => {
  it('computes the logged share of resolved entries', () => {
    expect(
      computeAdherence([
        log('1', NOW),
        log('2', NOW),
        log('3', NOW, 'skipped'),
      ])
    ).toEqual({ loggedCount: 2, skippedCount: 1, adherencePct: 67 });
  });

  it('returns null adherence when there is no history', () => {
    expect(computeAdherence([])).toEqual({
      loggedCount: 0,
      skippedCount: 0,
      adherencePct: null,
    });
  });
});
