export interface ParsedCoaFields {
  purity: string;
  lot: string;
  mass: string;
  endotoxin: string;
  heavyMetals: string;
}

/**
 * Deterministic, offline field extraction from pasted COA text.
 * It only reports what it can find verbatim; anything absent is returned as "Not detected".
 * It never evaluates quality or makes recommendations.
 */
export function parseCoaText(text: string): ParsedCoaFields {
  const purityMatch = text.match(/(\d{1,3}(?:\.\d{1,2})?)\s*%/);
  const lotMatch = text.match(/(?:Batch|Lot)(?:\s*\/\s*Lot)?[^:\n]*:\s*([A-Za-z0-9\-_]+)/i);
  const massMatch =
    text.match(/(?:average|measured)?\s*(?:mass|weight)[^0-9\n]{0,15}(\d+(?:\.\d+)?)\s*mg\b/i) ||
    text.match(/(\d+(?:\.\d+)?)\s*mg\b/i);
  const hasEndotoxinPass = /endotoxin[^\n]*(pass|<\s*\d)/i.test(text);
  const hasEndotoxinFail = /endotoxin[^\n]*fail/i.test(text);
  const hasHeavyMetalPass = /(heavy\s*metal|metals?)[^\n]*(pass|within[^\n]*limit)/i.test(text);
  const hasHeavyMetalFail = /(heavy\s*metal|metals?)[^\n]*fail/i.test(text);

  return {
    purity: purityMatch ? `${purityMatch[1]}%` : 'Not detected',
    lot: lotMatch ? lotMatch[1] : 'Not detected',
    mass: massMatch ? `${massMatch[1]} mg` : 'Not detected',
    endotoxin: hasEndotoxinPass
      ? 'Pass indicator found'
      : hasEndotoxinFail
        ? 'Fail indicator found'
        : 'Not specified',
    heavyMetals: hasHeavyMetalPass
      ? 'Pass indicator found'
      : hasHeavyMetalFail
        ? 'Fail indicator found'
        : 'Not specified',
  };
}
