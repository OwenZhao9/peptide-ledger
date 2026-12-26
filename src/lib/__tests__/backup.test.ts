import { describe, expect, it } from 'vitest';
import { parseBackup } from '../backup';

const vial = {
  id: 'v1',
  name: 'BPC-157',
  shortCode: 'BPC',
  color: '#0D9488',
  totalMg: 5,
  waterMl: 2,
  remainingMg: 5,
  reconstitutedDate: '2026-12-27',
  lotNumber: '',
  expDate: '',
  defaultDoseAmount: 0,
  defaultDoseUnit: 'mcg',
  syringeId: 'u100_1ml',
};

describe('parseBackup', () => {
  it('accepts a minimal valid backup and defaults missing collections to empty arrays', () => {
    const r = parseBackup(JSON.stringify({ vials: [vial] }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.vials).toHaveLength(1);
      expect(r.data.unopened).toEqual([]);
      expect(r.data.schedule).toEqual([]);
      expect(r.data.logs).toEqual([]);
      expect(r.data.wellness).toBeUndefined();
    }
  });

  it('rejects non-JSON input', () => {
    const r = parseBackup('not json');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/valid JSON/);
  });

  it('rejects malformed vial records rather than passing them through', () => {
    const r = parseBackup(JSON.stringify({ vials: [{ id: 'v1', name: 'X' }] }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/vial/);
  });

  it('rejects non-array collections', () => {
    const r = parseBackup(JSON.stringify({ vials: [vial], logs: 'oops' }));
    expect(r.ok).toBe(false);
  });

  it('rejects logs with invalid timestamps', () => {
    const badLog = {
      id: 'l1',
      vialId: 'v1',
      peptideName: 'BPC-157',
      doseAmount: 250,
      doseUnit: 'mcg',
      drawUnits: 10,
      drawMl: 0.1,
      timestamp: 'not-a-date',
      status: 'logged',
    };
    const r = parseBackup(JSON.stringify({ vials: [vial], logs: [badLog] }));
    expect(r.ok).toBe(false);
  });
});
