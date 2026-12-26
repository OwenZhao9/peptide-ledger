import { describe, expect, it } from 'vitest';
import { calculateReconstitution, getSuggestedSite } from '../../data/constants';
import type { DoseLogEntry } from '../../types';

describe('calculateReconstitution', () => {
  it('computes the 5 mg / 2 mL / 250 mcg case', () => {
    const r = calculateReconstitution({
      vialMg: 5,
      waterMl: 2,
      doseAmount: 250,
      doseUnit: 'mcg',
      syringeId: 'u100_1ml',
    });
    expect(r.concentrationMgPerMl).toBeCloseTo(2.5, 6);
    expect(r.doseMg).toBeCloseTo(0.25, 6);
    expect(r.drawMl).toBeCloseTo(0.1, 6);
    expect(r.drawUnits).toBeCloseTo(10, 6);
    expect(r.dosesPerVial).toBe(20);
    expect(r.exceedsSyringe).toBe(false);
  });

  it('flags a draw that exceeds the syringe capacity', () => {
    const ok = calculateReconstitution({
      vialMg: 5,
      waterMl: 2,
      doseAmount: 2.5,
      doseUnit: 'mg',
      syringeId: 'u100_1ml',
    });
    expect(ok.drawUnits).toBeCloseTo(100, 6);
    expect(ok.exceedsSyringe).toBe(false);

    const tooBig = calculateReconstitution({
      vialMg: 5,
      waterMl: 1,
      doseAmount: 2.5,
      doseUnit: 'mg',
      syringeId: 'u100_03ml',
    });
    expect(tooBig.exceedsSyringe).toBe(true);
  });

  it('uses the U-40 scale for U-40 syringes', () => {
    const r = calculateReconstitution({
      vialMg: 10,
      waterMl: 1,
      doseAmount: 1,
      doseUnit: 'mg',
      syringeId: 'u40_1ml',
    });
    expect(r.drawMl).toBeCloseTo(0.1, 6);
    expect(r.drawUnits).toBeCloseTo(4, 6);
  });

  it('flags sub-1-unit draws as too small to measure', () => {
    const r = calculateReconstitution({
      vialMg: 5,
      waterMl: 2,
      doseAmount: 5,
      doseUnit: 'mcg',
      syringeId: 'u100_1ml',
    });
    expect(r.drawUnits).toBeLessThan(1);
    expect(r.tooSmallToMeasure).toBe(true);
    expect(r.exceedsSyringe).toBe(false);
  });
});

describe('getSuggestedSite', () => {
  const mk = (
    id: string,
    siteId: DoseLogEntry['siteId'],
    status: 'logged' | 'skipped' = 'logged'
  ): DoseLogEntry => ({
    id,
    vialId: 'v',
    peptideName: 'BPC-157',
    doseAmount: 250,
    doseUnit: 'mcg',
    drawUnits: 10,
    drawMl: 0.1,
    siteId,
    timestamp: new Date().toISOString(),
    status,
  });

  it('picks the first site not used in the last four logged doses', () => {
    const res = getSuggestedSite([
      mk('a', 'ab_ul'),
      mk('b', 'ab_ur'),
      mk('c', 'ab_ll'),
      mk('d', 'ab_lr'),
    ]);
    expect(res.recentIds).toEqual(['ab_ul', 'ab_ur', 'ab_ll', 'ab_lr']);
    expect(res.suggested).toBe('thigh_l');
  });

  it('ignores skipped entries without a site', () => {
    const res = getSuggestedSite([mk('skip', undefined, 'skipped')]);
    expect(res.recentIds).toEqual([]);
    expect(res.suggested).toBe('ab_ul');
  });
});
