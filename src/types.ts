export type DoseUnit = 'mcg' | 'mg' | 'IU';

export type CoaResult = 'pass' | 'fail' | 'not-tested';

export type SyringeId = 'u100_1ml' | 'u100_05ml' | 'u100_03ml' | 'u40_1ml';

export interface SyringeSpec {
  id: SyringeId;
  label: string;
  shortLabel: string;
  maxMl: number;
  maxUnits: number;
  unitsPerMl: number;
  majorStep: number;
  minorStep: number;
}

export type InjectionSiteId =
  | 'ab_ul'
  | 'ab_ur'
  | 'ab_ll'
  | 'ab_lr'
  | 'thigh_l'
  | 'thigh_r'
  | 'delt_l'
  | 'delt_r'
  | 'glute_l'
  | 'glute_r';

export interface InjectionSiteInfo {
  id: InjectionSiteId;
  label: string;
  shortLabel: string;
  side: 'front' | 'back';
  x: number;
  y: number;
}

export interface Vial {
  id: string;
  name: string;
  shortCode: string;
  color: string;
  totalMg: number;
  waterMl: number;
  remainingMg: number;
  reconstitutedDate: string; // ISO YYYY-MM-DD
  lotNumber: string;
  expDate: string;
  coaPurity?: string;
  coaLab?: string;
  coaVerified?: boolean;
  coaEndotoxin?: CoaResult;
  coaHeavyMetals?: CoaResult;
  defaultDoseAmount: number;
  defaultDoseUnit: DoseUnit;
  syringeId: SyringeId;
}

export interface ScheduledDose {
  id: string;
  vialId: string;
  peptideName: string;
  shortCode: string;
  color: string;
  timeLabel: string; // e.g., "07:30 AM"
  countdownText: string;
  frequency?: string;
  /** ISO YYYY-MM-DD for recurring occurrences; absent means today's item. */
  dueDate?: string;
  doseAmount: number;
  doseUnit: DoseUnit;
  drawUnits: number;
  drawMl: number;
  syringeId: SyringeId;
  status: 'upcoming' | 'logged' | 'skipped' | 'snoozed';
  loggedAt?: string;
  siteId?: InjectionSiteId;
}

export interface DoseLogEntry {
  id: string;
  vialId: string;
  peptideName: string;
  doseAmount: number;
  doseUnit: DoseUnit;
  drawUnits: number;
  drawMl: number;
  siteId?: InjectionSiteId;
  timestamp: string;
  status: 'logged' | 'skipped';
}

export interface WellnessCheckIn {
  date: string;
  sleepScore: number; // 1-10
  energyScore: number; // 1-10
  restingHr?: number;
  notes: string;
}

export interface UnopenedVial {
  id: string;
  name: string;
  shortCode: string;
  color: string;
  mgPerVial: number;
  quantity: number;
  lotNumber: string;
  expDate: string;
  coaPurity?: string;
  coaLab?: string;
  coaEndotoxin?: CoaResult;
  coaHeavyMetals?: CoaResult;
}

export interface CompoundRef {
  id: string;
  name: string;
  category: string;
  halfLifeHours: number;
  halfLifeLabel: string;
  evidenceLevel: 'Clinical / Approved' | 'Early Human' | 'Preclinical / Animal';
  mechanism: string;
  storage: string;
  keyNotes: string;
  referenceLabel: string;
}

export interface AiConfig {
  provider: 'openai' | 'openrouter' | 'deepseek';
  apiKey: string;
  model: string;
}

export type NavTab = 'today' | 'calculator' | 'stack' | 'analytics' | 'science' | 'settings';
