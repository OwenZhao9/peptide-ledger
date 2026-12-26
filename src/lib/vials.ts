import { localDateKey, makeShortCode } from '../data/constants';
import { CoaResult, DoseUnit, SyringeId, Vial } from '../types';

export interface VialDraft {
  name: string;
  shortCode?: string;
  color?: string;
  totalMg: number;
  waterMl: number;
  remainingMg?: number;
  reconstitutedDate?: string;
  lotNumber?: string;
  expDate?: string;
  coaPurity?: string;
  coaLab?: string;
  coaVerified?: boolean;
  coaEndotoxin?: CoaResult;
  coaHeavyMetals?: CoaResult;
  defaultDoseAmount?: number;
  defaultDoseUnit?: DoseUnit;
  syringeId?: SyringeId;
}

/**
 * Single factory for creating a Vial. Never invents lot numbers, expiry dates
 * or default doses: anything the user did not provide stays empty or zero.
 */
export function createVial(draft: VialDraft): Vial {
  const name = draft.name.trim();
  return {
    id: `vial-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name,
    shortCode: draft.shortCode ?? makeShortCode(name),
    color: draft.color ?? '#0D9488',
    totalMg: draft.totalMg,
    waterMl: draft.waterMl,
    remainingMg: draft.remainingMg ?? draft.totalMg,
    reconstitutedDate: draft.reconstitutedDate ?? localDateKey(new Date()),
    lotNumber: draft.lotNumber?.trim() ?? '',
    expDate: draft.expDate?.trim() ?? '',
    coaPurity: draft.coaPurity,
    coaLab: draft.coaLab,
    coaVerified: draft.coaVerified ?? false,
    coaEndotoxin: draft.coaEndotoxin,
    coaHeavyMetals: draft.coaHeavyMetals,
    defaultDoseAmount: draft.defaultDoseAmount ?? 0,
    defaultDoseUnit: draft.defaultDoseUnit ?? 'mcg',
    syringeId: draft.syringeId ?? 'u100_1ml',
  };
}
