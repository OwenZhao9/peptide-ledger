import { describe, expect, it } from 'vitest';
import { parseCoaText } from '../coa';

const SAMPLE = `SAMPLE CERTIFICATE - illustrative only, not a real lab report
CERTIFICATE OF ANALYSIS - JANOSHIK ANALYTICAL
Sample: BPC-157 Lyophilized Powder
Batch / Lot: LOT-26A-119
Measured Purity: 99.42%
Average Mass: 5.14 mg / vial
Endotoxins: < 0.05 EU/mg (PASS)
Heavy Metals (Pb, As, Hg, Cd): Within USP limits (PASS)`;

describe('parseCoaText', () => {
  it('extracts purity, lot and mass verbatim from the sample certificate', () => {
    const r = parseCoaText(SAMPLE);
    expect(r.purity).toBe('99.42%');
    expect(r.lot).toBe('LOT-26A-119');
    expect(r.mass).toBe('5.14 mg');
    expect(r.endotoxin).toBe('Pass indicator found');
    expect(r.heavyMetals).toBe('Pass indicator found');
  });

  it('reports Not detected / Not specified instead of guessing when fields are absent', () => {
    const r = parseCoaText('No certificate data here at all.');
    expect(r.purity).toBe('Not detected');
    expect(r.lot).toBe('Not detected');
    expect(r.mass).toBe('Not detected');
    expect(r.endotoxin).toBe('Not specified');
    expect(r.heavyMetals).toBe('Not specified');
  });

  it('surfaces a failure indicator when present', () => {
    const r = parseCoaText('Endotoxin: FAIL (1.2 EU/mg)\nHeavy Metals: FAIL');
    expect(r.endotoxin).toBe('Fail indicator found');
    expect(r.heavyMetals).toBe('Fail indicator found');
  });
});
