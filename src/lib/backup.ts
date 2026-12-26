import {
  DoseLogEntry,
  DoseUnit,
  ScheduledDose,
  UnopenedVial,
  Vial,
  WellnessCheckIn,
} from '../types';

export interface BackupPayload {
  vials: Vial[];
  unopened: UnopenedVial[];
  schedule: ScheduledDose[];
  logs: DoseLogEntry[];
  wellness?: WellnessCheckIn;
}

export type ParseBackupResult =
  | { ok: true; data: BackupPayload }
  | { ok: false; error: string };

type Dict = Record<string, unknown>;

function isObject(value: unknown): value is Dict {
  return typeof value === 'object' && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isValidVial(v: unknown): v is Vial {
  if (!isObject(v)) return false;
  return (
    isNonEmptyString(v.id) &&
    isNonEmptyString(v.name) &&
    isFiniteNumber(v.totalMg) &&
    v.totalMg > 0 &&
    isFiniteNumber(v.waterMl) &&
    v.waterMl > 0 &&
    isFiniteNumber(v.remainingMg) &&
    typeof v.reconstitutedDate === 'string' &&
    typeof v.defaultDoseAmount === 'number'
  );
}

function isValidUnopened(v: unknown): v is UnopenedVial {
  if (!isObject(v)) return false;
  return (
    isNonEmptyString(v.id) &&
    isNonEmptyString(v.name) &&
    isFiniteNumber(v.mgPerVial) &&
    v.mgPerVial > 0 &&
    isFiniteNumber(v.quantity) &&
    v.quantity >= 0
  );
}

function isValidSchedule(v: unknown): v is ScheduledDose {
  if (!isObject(v)) return false;
  return (
    isNonEmptyString(v.id) &&
    isNonEmptyString(v.vialId) &&
    isNonEmptyString(v.peptideName) &&
    isFiniteNumber(v.doseAmount) &&
    v.doseAmount > 0 &&
    isFiniteNumber(v.drawUnits) &&
    typeof v.status === 'string'
  );
}

function isValidLog(v: unknown): v is DoseLogEntry {
  if (!isObject(v)) return false;
  return (
    isNonEmptyString(v.id) &&
    isNonEmptyString(v.peptideName) &&
    isFiniteNumber(v.doseAmount) &&
    typeof v.timestamp === 'string' &&
    !Number.isNaN(new Date(v.timestamp).getTime()) &&
    (v.status === 'logged' || v.status === 'skipped')
  );
}

function isValidWellness(v: unknown): v is WellnessCheckIn {
  if (!isObject(v)) return false;
  return (
    typeof v.date === 'string' &&
    isFiniteNumber(v.sleepScore) &&
    isFiniteNumber(v.energyScore) &&
    typeof v.notes === 'string'
  );
}

/**
 * Validates and normalises an imported JSON backup. Missing optional collections
 * are returned as empty arrays so stale in-memory data is never mixed with an import.
 */
export function parseBackup(raw: string): ParseBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'File is not valid JSON.' };
  }
  if (!isObject(parsed)) return { ok: false, error: 'Backup root must be a JSON object.' };

  const { vials, unopened, schedule, logs, wellness } = parsed;
  if (!Array.isArray(vials) || !vials.every(isValidVial)) {
    return { ok: false, error: 'Backup contains invalid vial records.' };
  }

  const normalisedUnopened = unopened === undefined ? [] : unopened;
  if (!Array.isArray(normalisedUnopened) || !normalisedUnopened.every(isValidUnopened)) {
    return { ok: false, error: 'Backup contains invalid unopened stock records.' };
  }

  const normalisedSchedule = schedule === undefined ? [] : schedule;
  if (!Array.isArray(normalisedSchedule) || !normalisedSchedule.every(isValidSchedule)) {
    return { ok: false, error: 'Backup contains invalid scheduled dose records.' };
  }

  const normalisedLogs = logs === undefined ? [] : logs;
  if (!Array.isArray(normalisedLogs) || !normalisedLogs.every(isValidLog)) {
    return { ok: false, error: 'Backup contains invalid dose log records.' };
  }

  let normalisedWellness: WellnessCheckIn | undefined;
  if (wellness !== undefined) {
    if (!isValidWellness(wellness)) {
      return { ok: false, error: 'Backup contains an invalid wellness check-in.' };
    }
    normalisedWellness = wellness;
  }

  return {
    ok: true,
    data: {
      vials,
      unopened: normalisedUnopened,
      schedule: normalisedSchedule,
      logs: normalisedLogs,
      wellness: normalisedWellness,
    },
  };
}
