import { useEffect, useState } from 'react';
import {
  createEmptyWellness,
  DEFAULT_AI_CONFIG,
  getSuggestedSite,
  INITIAL_LOGS,
  INITIAL_SCHEDULE,
  INITIAL_UNOPENED,
  INITIAL_VIALS,
  INITIAL_WELLNESS,
  localDateKey,
} from '../data/constants';
import { parseBackup } from './backup';
import { createVial } from './vials';
import {
  AiConfig,
  CoaResult,
  DoseLogEntry,
  InjectionSiteId,
  ScheduledDose,
  UnopenedVial,
  Vial,
  WellnessCheckIn,
} from '../types';

const STORAGE_KEY = 'peptide_ledger_v1';

function addDaysKey(dateKey: string, days: number): string {
  const parts = dateKey.split('-').map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2] + days);
  return localDateKey(d);
}

export function intervalDaysFor(frequency: string): number {
  const map: Record<string, number> = {
    Daily: 1,
    'Every 2d': 2,
    'Every 3d': 3,
    Weekly: 7,
  };
  return map[frequency] ?? 1;
}

/**
 * Builds the next occurrence for a recurring schedule item once the current
 * one is logged or skipped. Non-recurring items return null.
 */
export function buildNextOccurrence(target: ScheduledDose, now: Date): ScheduledDose | null {
  if (!target.frequency) return null;
  if (target.status === 'logged' || target.status === 'skipped') return null;
  const dueDate = addDaysKey(localDateKey(now), intervalDaysFor(target.frequency));
  return {
    ...target,
    id: `sch-${now.getTime()}-next`,
    status: 'upcoming',
    loggedAt: undefined,
    siteId: undefined,
    dueDate,
    countdownText: `Next · ${dueDate}`,
  };
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Corrupted storage falls back to the sample dataset.
  }
  return null;
}

export interface CoaPatch {
  purity: string;
  lab: string;
  verified: boolean;
  endotoxin: CoaResult;
  heavyMetals: CoaResult;
}

export interface ImportResult {
  ok: boolean;
  error?: string;
}

export function useLedger() {
  const [saved] = useState(loadSavedState);

  const [vials, setVials] = useState<Vial[]>(() => saved?.vials ?? INITIAL_VIALS);
  const [unopened, setUnopened] = useState<UnopenedVial[]>(
    () => saved?.unopened ?? INITIAL_UNOPENED
  );
  const [schedule, setSchedule] = useState<ScheduledDose[]>(
    () => saved?.schedule ?? INITIAL_SCHEDULE
  );
  const [logs, setLogs] = useState<DoseLogEntry[]>(() => saved?.logs ?? INITIAL_LOGS);
  const [wellness, setWellness] = useState<WellnessCheckIn>(
    () => saved?.wellness ?? INITIAL_WELLNESS
  );
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => saved?.aiConfig ?? DEFAULT_AI_CONFIG);
  const [loggingDose, setLoggingDose] = useState<ScheduledDose | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ vials, unopened, schedule, logs, wellness, aiConfig })
      );
    } catch {
      // Storage quota or privacy mode; keep working in memory.
    }
  }, [vials, unopened, schedule, logs, wellness, aiConfig]);

  const { suggested, recentIds } = getSuggestedSite(logs);

  const confirmDose = (doseId: string, siteId: InjectionSiteId, actualAmount: number) => {
    const target = schedule.find((s) => s.id === doseId);
    if (!target || !Number.isFinite(actualAmount) || actualAmount <= 0) return;

    const now = new Date();
    const nowStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const proportion = target.doseAmount > 0 ? actualAmount / target.doseAmount : 0;
    const scaledUnits = Number((target.drawUnits * proportion).toFixed(1));
    const scaledMl = Number((target.drawMl * proportion).toFixed(3));

    setSchedule((prev) =>
      prev.map((s) =>
        s.id === doseId
          ? {
              ...s,
              status: 'logged',
              loggedAt: nowStr,
              siteId,
              doseAmount: actualAmount,
              drawUnits: scaledUnits,
              drawMl: scaledMl,
            }
          : s
      )
    );

    const amountMg = target.doseUnit === 'mcg' ? actualAmount / 1000 : actualAmount;
    setVials((prev) =>
      prev.map((v) =>
        v.id === target.vialId
          ? { ...v, remainingMg: Math.max(0, Number((v.remainingMg - amountMg).toFixed(3))) }
          : v
      )
    );

    setLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        vialId: target.vialId,
        peptideName: target.peptideName,
        doseAmount: actualAmount,
        doseUnit: target.doseUnit,
        drawUnits: scaledUnits,
        drawMl: scaledMl,
        siteId,
        timestamp: now.toISOString(),
        status: 'logged',
      },
      ...prev,
    ]);
    const next = buildNextOccurrence(target, now);
    if (next) setSchedule((prev) => (prev.some((s) => s.id === next.id) ? prev : [...prev, next]));
    setLoggingDose(null);
  };

  const skipDose = (doseId: string) => {
    const target = schedule.find((s) => s.id === doseId);
    if (!target) return;
    setSchedule((prev) => prev.map((s) => (s.id === doseId ? { ...s, status: 'skipped' } : s)));
    setLogs((prev) => [
      {
        id: `log-skip-${Date.now()}`,
        vialId: target.vialId,
        peptideName: target.peptideName,
        doseAmount: target.doseAmount,
        doseUnit: target.doseUnit,
        drawUnits: target.drawUnits,
        drawMl: target.drawMl,
        timestamp: new Date().toISOString(),
        status: 'skipped',
      },
      ...prev,
    ]);
    const next = buildNextOccurrence(target, new Date());
    if (next) setSchedule((prev) => (prev.some((s) => s.id === next.id) ? prev : [...prev, next]));
    setLoggingDose(null);
  };

  const snoozeDose = (doseId: string) => {
    setSchedule((prev) => prev.map((s) => (s.id === doseId ? { ...s, status: 'snoozed' } : s)));
  };

  const addSchedule = (item: ScheduledDose) => {
    setSchedule((prev) => [...prev, item]);
  };

  const saveAsVial = (vial: Vial) => {
    setVials((prev) => [vial, ...prev]);
  };

  const deleteVial = (id: string) => {
    const target = vials.find((v) => v.id === id);
    if (!target) return;
    const confirmed = window.confirm(
      `Delete ${target.name} (${target.lotNumber || 'no lot number'})? Scheduled doses for this vial will be removed too. Dose history is kept.`
    );
    if (!confirmed) return;
    setVials((prev) => prev.filter((v) => v.id !== id));
    setSchedule((prev) => prev.filter((s) => s.vialId !== id));
  };

  const updateVialCoa = (id: string, patch: CoaPatch) => {
    setVials((prev) =>
      prev.map((v) =>
        v.id === id
          ? {
              ...v,
              coaPurity: patch.purity.trim() || undefined,
              coaLab: patch.lab.trim() || undefined,
              coaVerified: patch.verified,
              coaEndotoxin: patch.endotoxin,
              coaHeavyMetals: patch.heavyMetals,
            }
          : v
      )
    );
  };

  const activateUnopened = (unopenedId: string, waterMl: number) => {
    const target = unopened.find((u) => u.id === unopenedId);
    if (!target || !Number.isFinite(waterMl) || waterMl <= 0) return;
    const newVial: Vial = createVial({
      name: target.name,
      shortCode: target.shortCode,
      color: target.color,
      totalMg: target.mgPerVial,
      waterMl,
      lotNumber: target.lotNumber,
      expDate: target.expDate,
      coaPurity: target.coaPurity,
      coaLab: target.coaLab,
      coaVerified: false,
      coaEndotoxin: target.coaEndotoxin,
      coaHeavyMetals: target.coaHeavyMetals,
      defaultDoseAmount: 0,
      defaultDoseUnit: 'mcg',
      syringeId: 'u100_1ml',
    });
    setVials((prev) => [newVial, ...prev]);
    setUnopened((prev) =>
      prev
        .map((u) => (u.id === unopenedId ? { ...u, quantity: u.quantity - 1 } : u))
        .filter((u) => u.quantity > 0)
    );
  };

  const addPastDose = (entry: DoseLogEntry) => {
    setLogs((prev) => [entry, ...prev]);
  };

  const exportJson = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      vials,
      unopened,
      schedule,
      logs,
      wellness,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `peptide-ledger-backup-${localDateKey(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = (raw: string): ImportResult => {
    const result = parseBackup(raw);
    if (!result.ok) return result;
    const { data } = result;
    setVials(data.vials);
    setUnopened(data.unopened);
    setSchedule(data.schedule);
    setLogs(data.logs);
    setWellness(data.wellness ?? createEmptyWellness());
    return { ok: true };
  };

  const resetDemo = () => {
    setVials(INITIAL_VIALS);
    setUnopened(INITIAL_UNOPENED);
    setSchedule(INITIAL_SCHEDULE);
    setLogs(INITIAL_LOGS);
    setWellness(INITIAL_WELLNESS);
  };

  const clearAll = () => {
    setVials([]);
    setUnopened([]);
    setSchedule([]);
    setLogs([]);
    setWellness(createEmptyWellness());
    setAiConfig(DEFAULT_AI_CONFIG);
    setLoggingDose(null);
  };

  return {
    vials,
    unopened,
    schedule,
    logs,
    wellness,
    aiConfig,
    loggingDose,
    suggested,
    recentIds,
    setWellness,
    setAiConfig,
    setLoggingDose,
    confirmDose,
    skipDose,
    snoozeDose,
    addSchedule,
    saveAsVial,
    deleteVial,
    updateVialCoa,
    activateUnopened,
    addPastDose,
    exportJson,
    importJson,
    resetDemo,
    clearAll,
  };
}
