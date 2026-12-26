import {
  AiConfig,
  CompoundRef,
  DoseLogEntry,
  DoseUnit,
  InjectionSiteId,
  InjectionSiteInfo,
  ScheduledDose,
  SyringeId,
  SyringeSpec,
  UnopenedVial,
  Vial,
  WellnessCheckIn,
} from '../types';

export const SYRINGE_SPECS: Record<SyringeId, SyringeSpec> = {
  u100_1ml: {
    id: 'u100_1ml',
    label: 'U-100 · 1.0 mL',
    shortLabel: '1 mL (U-100)',
    maxMl: 1.0,
    maxUnits: 100,
    unitsPerMl: 100,
    majorStep: 10,
    minorStep: 2,
  },
  u100_05ml: {
    id: 'u100_05ml',
    label: 'U-100 · 0.5 mL',
    shortLabel: '0.5 mL (U-50)',
    maxMl: 0.5,
    maxUnits: 50,
    unitsPerMl: 100,
    majorStep: 10,
    minorStep: 1,
  },
  u100_03ml: {
    id: 'u100_03ml',
    label: 'U-100 · 0.3 mL',
    shortLabel: '0.3 mL (U-30)',
    maxMl: 0.3,
    maxUnits: 30,
    unitsPerMl: 100,
    majorStep: 5,
    minorStep: 1,
  },
  u40_1ml: {
    id: 'u40_1ml',
    label: 'U-40 · 1.0 mL',
    shortLabel: '1 mL (U-40)',
    maxMl: 1.0,
    maxUnits: 40,
    unitsPerMl: 40,
    majorStep: 5,
    minorStep: 1,
  },
};

export const INJECTION_SITES: InjectionSiteInfo[] = [
  { id: 'ab_ul', label: 'Abdomen · Upper Left', shortLabel: 'Abdomen UL', side: 'front', x: 116, y: 128 },
  { id: 'ab_ur', label: 'Abdomen · Upper Right', shortLabel: 'Abdomen UR', side: 'front', x: 84, y: 128 },
  { id: 'ab_ll', label: 'Abdomen · Lower Left', shortLabel: 'Abdomen LL', side: 'front', x: 118, y: 152 },
  { id: 'ab_lr', label: 'Abdomen · Lower Right', shortLabel: 'Abdomen LR', side: 'front', x: 82, y: 152 },
  { id: 'thigh_l', label: 'Thigh · Left Outer', shortLabel: 'Left Thigh', side: 'front', x: 122, y: 215 },
  { id: 'thigh_r', label: 'Thigh · Right Outer', shortLabel: 'Right Thigh', side: 'front', x: 78, y: 215 },
  { id: 'delt_l', label: 'Deltoid · Left', shortLabel: 'Left Arm', side: 'back', x: 142, y: 82 },
  { id: 'delt_r', label: 'Deltoid · Right', shortLabel: 'Right Arm', side: 'back', x: 58, y: 82 },
  { id: 'glute_l', label: 'Glute · Upper Left', shortLabel: 'Left Glute', side: 'back', x: 116, y: 170 },
  { id: 'glute_r', label: 'Glute · Upper Right', shortLabel: 'Right Glute', side: 'back', x: 84, y: 170 },
];

export function calculateReconstitution(params: {
  vialMg: number;
  waterMl: number;
  doseAmount: number;
  doseUnit: DoseUnit;
  syringeId: SyringeId;
}) {
  const { vialMg, waterMl, doseAmount, doseUnit, syringeId } = params;
  const spec = SYRINGE_SPECS[syringeId];

  const safeVialMg = Math.max(0.01, vialMg || 0);
  const safeWaterMl = Math.max(0.1, waterMl || 0);

  // Concentration in mg/mL (note: IU mode uses standard 1:100 mcg-equivalent scaling for demo reference)
  const concentrationMgPerMl = safeVialMg / safeWaterMl;
  const concentrationMcgPerMl = concentrationMgPerMl * 1000;

  let doseMg = doseAmount;
  if (doseUnit === 'mcg') doseMg = doseAmount / 1000;
  if (doseUnit === 'IU') doseMg = doseAmount * 0.01; // Reference conversion note shown in UI

  const drawMl = doseMg / concentrationMgPerMl;
  const drawUnits = drawMl * spec.unitsPerMl;
  const dosesPerVial = doseMg > 0 ? Math.floor(safeVialMg / doseMg) : 0;
  const exceedsSyringe = drawUnits > spec.maxUnits;
  const tooSmallToMeasure = drawUnits > 0 && drawUnits < 1;

  return {
    concentrationMgPerMl,
    concentrationMcgPerMl,
    doseMg,
    drawMl,
    drawUnits,
    dosesPerVial,
    exceedsSyringe,
    tooSmallToMeasure,
    spec,
  };
}

export function getSuggestedSite(logs: DoseLogEntry[]): {
  suggested: InjectionSiteId;
  recentIds: InjectionSiteId[];
} {
  const recentLogs = logs.filter((l) => l.status === 'logged').slice(0, 4);
  const recentIds = recentLogs
    .map((l) => l.siteId)
    .filter((id): id is InjectionSiteId => Boolean(id));
  const candidate = INJECTION_SITES.find((s) => !recentIds.includes(s.id));
  return {
    suggested: candidate ? candidate.id : INJECTION_SITES[0].id,
    recentIds,
  };
}

export function daysSince(isoDate: string): number {
  const d = new Date(isoDate);
  const now = new Date();
  return Math.max(0, Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24)));
}

export function makeShortCode(name: string, fallback = 'PEP'): string {
  return name.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase() || fallback;
}

export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createEmptyWellness(): WellnessCheckIn {
  return {
    date: localDateKey(new Date()),
    sleepScore: 5,
    energyScore: 5,
    notes: '',
  };
}

export const INITIAL_VIALS: Vial[] = [
  {
    id: 'vial-bpc',
    name: 'BPC-157',
    shortCode: 'BPC',
    color: '#0D9488',
    totalMg: 5,
    waterMl: 2,
    remainingMg: 3.5,
    reconstitutedDate: new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10),
    lotNumber: 'LOT-26A-119',
    expDate: '2027-09',
    coaPurity: '99.4% HPLC',
    coaLab: 'Janoshik Analytical (Sample)',
    coaVerified: true,
    coaEndotoxin: 'pass',
    coaHeavyMetals: 'pass',
    defaultDoseAmount: 250,
    defaultDoseUnit: 'mcg',
    syringeId: 'u100_1ml',
  },
  {
    id: 'vial-tb',
    name: 'TB-500',
    shortCode: 'TB',
    color: '#2563EB',
    totalMg: 5,
    waterMl: 2,
    remainingMg: 2.0,
    reconstitutedDate: new Date(Date.now() - 22 * 86400000).toISOString().slice(0, 10),
    lotNumber: 'LOT-26B-042',
    expDate: '2027-11',
    coaPurity: '98.9% HPLC',
    coaLab: 'Third-Party Lab (Sample)',
    coaVerified: true,
    coaEndotoxin: 'pass',
    coaHeavyMetals: 'pass',
    defaultDoseAmount: 1.0,
    defaultDoseUnit: 'mg',
    syringeId: 'u100_1ml',
  },
  {
    id: 'vial-sem',
    name: 'GLP-1 Reference',
    shortCode: 'GLP',
    color: '#7C3AED',
    totalMg: 5,
    waterMl: 2,
    remainingMg: 1.25,
    reconstitutedDate: new Date(Date.now() - 19 * 86400000).toISOString().slice(0, 10),
    lotNumber: 'LOT-26C-808',
    expDate: '2028-02',
    coaPurity: '99.1% HPLC',
    coaLab: 'Chromatography Verified (Sample)',
    coaVerified: true,
    coaEndotoxin: 'pass',
    coaHeavyMetals: 'pass',
    defaultDoseAmount: 250,
    defaultDoseUnit: 'mcg',
    syringeId: 'u100_05ml',
  },
];

export const INITIAL_SCHEDULE: ScheduledDose[] = [
  {
    id: 'sch-1',
    vialId: 'vial-bpc',
    peptideName: 'BPC-157',
    shortCode: 'BPC',
    color: '#0D9488',
    timeLabel: '07:30 AM',
    countdownText: 'Logged at 07:34',
    doseAmount: 250,
    doseUnit: 'mcg',
    drawUnits: 10,
    drawMl: 0.1,
    syringeId: 'u100_1ml',
    status: 'logged',
    loggedAt: '07:34 AM',
    siteId: 'ab_ur',
  },
  {
    id: 'sch-2',
    vialId: 'vial-sem',
    peptideName: 'GLP-1 Reference',
    shortCode: 'GLP',
    color: '#7C3AED',
    timeLabel: '12:00 PM',
    countdownText: 'Due in 2h 15m',
    doseAmount: 250,
    doseUnit: 'mcg',
    drawUnits: 10,
    drawMl: 0.1,
    syringeId: 'u100_05ml',
    status: 'upcoming',
  },
  {
    id: 'sch-3',
    vialId: 'vial-tb',
    peptideName: 'TB-500',
    shortCode: 'TB',
    color: '#2563EB',
    timeLabel: '06:00 PM',
    countdownText: 'In 8h 15m',
    doseAmount: 1.0,
    doseUnit: 'mg',
    drawUnits: 40,
    drawMl: 0.4,
    syringeId: 'u100_1ml',
    status: 'upcoming',
  },
  {
    id: 'sch-4',
    vialId: 'vial-bpc',
    peptideName: 'BPC-157 (PM)',
    shortCode: 'BPC',
    color: '#0D9488',
    timeLabel: '09:30 PM',
    countdownText: 'In 11h 45m',
    doseAmount: 250,
    doseUnit: 'mcg',
    drawUnits: 10,
    drawMl: 0.1,
    syringeId: 'u100_1ml',
    status: 'upcoming',
  },
];

const DEMO_SITE_CYCLE: InjectionSiteId[] = [
  'ab_ul',
  'thigh_r',
  'glute_l',
  'delt_r',
  'ab_ll',
  'thigh_l',
  'ab_ur',
  'delt_l',
  'glute_r',
  'ab_lr',
];

/**
 * Deterministic sample dose history for the last 27 days (clearly sample data).
 * Generated from a fixed pattern so streak, adherence, heatmap and decay curve
 * are computed from real log entries rather than hard-coded numbers.
 */
function buildDemoLogs(): DoseLogEntry[] {
  const now = new Date();
  const entries: DoseLogEntry[] = [];
  const SKIP_DAYS = new Set([9, 18, 27]);

  // Most recent three entries: today, yesterday, two days ago.
  entries.push({
    id: 'log-1',
    vialId: 'vial-bpc',
    peptideName: 'BPC-157',
    doseAmount: 250,
    doseUnit: 'mcg',
    drawUnits: 10,
    drawMl: 0.1,
    siteId: 'ab_ur',
    timestamp: new Date(now.getTime() - 2 * 3600000).toISOString(),
    status: 'logged',
  });
  entries.push({
    id: 'log-2',
    vialId: 'vial-tb',
    peptideName: 'TB-500',
    doseAmount: 1,
    doseUnit: 'mg',
    drawUnits: 40,
    drawMl: 0.4,
    siteId: 'ab_ll',
    timestamp: new Date(now.getTime() - 26 * 3600000).toISOString(),
    status: 'logged',
  });
  entries.push({
    id: 'log-3',
    vialId: 'vial-bpc',
    peptideName: 'BPC-157',
    doseAmount: 250,
    doseUnit: 'mcg',
    drawUnits: 10,
    drawMl: 0.1,
    siteId: 'thigh_l',
    timestamp: new Date(now.getTime() - 48 * 3600000).toISOString(),
    status: 'logged',
  });

  for (let day = 3; day <= 27; day++) {
    const base = new Date(now.getTime() - day * 86400000);
    base.setHours(8, 30, 0, 0);
    const siteA = DEMO_SITE_CYCLE[day % DEMO_SITE_CYCLE.length];
    const skipped = SKIP_DAYS.has(day);

    entries.push({
      id: `log-demo-bpc-${day}`,
      vialId: 'vial-bpc',
      peptideName: 'BPC-157',
      doseAmount: 250,
      doseUnit: 'mcg',
      drawUnits: 10,
      drawMl: 0.1,
      siteId: siteA,
      timestamp: base.toISOString(),
      status: skipped ? 'skipped' : 'logged',
    });

    if (!skipped && day % 4 === 0) {
      const tbTime = new Date(base.getTime() + 2 * 3600000);
      entries.push({
        id: `log-demo-tb-${day}`,
        vialId: 'vial-tb',
        peptideName: 'TB-500',
        doseAmount: 1,
        doseUnit: 'mg',
        drawUnits: 40,
        drawMl: 0.4,
        siteId: DEMO_SITE_CYCLE[(day + 3) % DEMO_SITE_CYCLE.length],
        timestamp: tbTime.toISOString(),
        status: 'logged',
      });
    }

    if (!skipped && day % 7 === 0) {
      const glpTime = new Date(base.getTime() + 4 * 3600000);
      entries.push({
        id: `log-demo-glp-${day}`,
        vialId: 'vial-sem',
        peptideName: 'GLP-1 Reference',
        doseAmount: 250,
        doseUnit: 'mcg',
        drawUnits: 10,
        drawMl: 0.1,
        siteId: DEMO_SITE_CYCLE[(day + 6) % DEMO_SITE_CYCLE.length],
        timestamp: glpTime.toISOString(),
        status: 'logged',
      });
    }
  }

  return entries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

export const INITIAL_LOGS: DoseLogEntry[] = buildDemoLogs();

export const INITIAL_WELLNESS: WellnessCheckIn = {
  date: localDateKey(new Date()),
  sleepScore: 8,
  energyScore: 7,
  restingHr: 56,
  notes: 'Deep sleep improved; mild soreness after morning run.',
};

export const INITIAL_UNOPENED: UnopenedVial[] = [
  {
    id: 'unop-1',
    name: 'BPC-157',
    shortCode: 'BPC',
    color: '#0D9488',
    mgPerVial: 5,
    quantity: 2,
    lotNumber: 'LOT-26A-119',
    expDate: '2027-09',
    coaPurity: '99.4% HPLC',
    coaLab: 'Janoshik Analytical (Sample)',
    coaEndotoxin: 'pass',
    coaHeavyMetals: 'pass',
  },
  {
    id: 'unop-2',
    name: 'GHK-Cu',
    shortCode: 'GHK',
    color: '#059669',
    mgPerVial: 50,
    quantity: 1,
    lotNumber: 'LOT-26D-301',
    expDate: '2028-01',
    coaPurity: '99.1% HPLC',
    coaLab: 'Third-Party Lab (Sample)',
    coaEndotoxin: 'pass',
    coaHeavyMetals: 'pass',
  },
];

export const COMPOUND_REFERENCES: CompoundRef[] = [
  {
    id: 'bpc-157',
    name: 'BPC-157 (Body Protection Compound)',
    category: 'Tissue & GI Research',
    halfLifeHours: 4,
    halfLifeLabel: '~4 hours (estimated)',
    evidenceLevel: 'Preclinical / Animal',
    mechanism: 'Synthetic pentadecapeptide studied for angiogenesis modulation, nitric oxide pathway signaling, and tendon/GI mucosal repair in animal models.',
    storage: 'Lyophilized: -20°C long-term; Reconstituted: 2–8°C (refrigerated), protect from light, typical 28-day stability window.',
    keyNotes: 'Most published efficacy data is preclinical (rodent/cell). Limited peer-reviewed human RCT data exists.',
    referenceLabel: 'Seiwerth et al., Curr Pharm Des (PubMed)',
  },
  {
    id: 'tb-500',
    name: 'TB-500 (Thymosin Beta-4 Fragment)',
    category: 'Cellular Migration & Recovery',
    halfLifeHours: 60,
    halfLifeLabel: '~2.5 days (estimated)',
    evidenceLevel: 'Preclinical / Animal',
    mechanism: 'Actin-sequestering peptide fragment studied for endothelial cell migration, anti-inflammatory signaling, and dermal/cardiac tissue remodeling.',
    storage: 'Lyophilized: -20°C; Reconstituted: 2–8°C, avoid vigorous shaking (swirl gently).',
    keyNotes: 'Longer modeled systemic persistence than BPC-157; human clinical evidence remains investigational.',
    referenceLabel: 'Goldstein et al., Ann NY Acad Sci (PubMed)',
  },
  {
    id: 'glp-1',
    name: 'Semaglutide (GLP-1 Receptor Agonist)',
    category: 'Metabolic & Glycemic',
    halfLifeHours: 168,
    halfLifeLabel: '~7 days (168 hours)',
    evidenceLevel: 'Clinical / Approved',
    mechanism: 'Long-acting GLP-1 receptor agonist enhancing glucose-dependent insulin secretion, slowing gastric emptying, and modulating hypothalamic satiety centers.',
    storage: 'Refrigerate 2–8°C prior to first use; avoid freezing.',
    keyNotes: 'Extensive Phase III clinical trial data (STEP / SUSTAIN). Requires licensed medical supervision.',
    referenceLabel: 'Wilding et al., NEJM 2021 (Clinical)',
  },
  {
    id: 'ghk-cu',
    name: 'GHK-Cu (Copper Tripeptide-1)',
    category: 'Skin & Extracellular Matrix',
    halfLifeHours: 1.5,
    halfLifeLabel: '~1–2 hours (plasma)',
    evidenceLevel: 'Early Human',
    mechanism: 'Naturally occurring copper-binding tripeptide studied for collagen synthesis, gene expression reset, and antioxidant enzyme upregulation.',
    storage: 'Store away from light at 2–8°C once reconstituted; blue-violet color is normal due to copper ion.',
    keyNotes: 'Strongest human evidence is in topical dermatology; injectable longevity protocols remain exploratory.',
    referenceLabel: 'Pickart & Margolina, Int J Mol Sci',
  },
];

export const DEFAULT_AI_CONFIG: AiConfig = {
  provider: 'openai',
  apiKey: '',
  model: 'gpt-4o-mini',
};
