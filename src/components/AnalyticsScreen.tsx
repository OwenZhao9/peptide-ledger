import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Calendar, CheckCircle2, Flame, Plus, Target, Upload } from 'lucide-react';
import { INJECTION_SITES, calculateReconstitution, localDateKey } from '../data/constants';
import { computeAdherence, computeCurrentStreak, getRecentDays } from '../lib/stats';
import { DoseLogEntry, DoseUnit, Vial, WellnessCheckIn } from '../types';
import { AnimatedNumber } from './AnimatedNumber';
import { NumberInput } from './NumberInput';

interface WearableRow {
  date: string;
  sleepScore: number;
  hrvMs: number;
  rhr: number;
}

const WEARABLE_STORAGE_KEY = 'peptide_ledger_wearable_v1';

const SAMPLE_WEARABLE_CSV = `date,sleep_score,hrv_ms,resting_hr
2026-12-21,78,52,58
2026-12-22,82,56,57
2026-12-23,74,49,60
2026-12-24,85,61,55
2026-12-25,88,64,54
2026-12-26,86,62,55
2026-12-27,89,67,53`;

function parseWearableCsv(csvText: string): { rows: WearableRow[]; error?: string } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return { rows: [], error: 'CSV needs a header row and at least one data row.' };

  const header = lines[0].toLowerCase().split(',').map((s) => s.trim());
  const dateIdx = header.findIndex((h) => h.includes('date'));
  const sleepIdx = header.findIndex((h) => h.includes('sleep'));
  const hrvIdx = header.findIndex((h) => h.includes('hrv'));
  const rhrIdx = header.findIndex((h) => h.includes('hr') && !h.includes('hrv'));
  if (dateIdx < 0 || hrvIdx < 0) {
    return { rows: [], error: 'Expected columns: date, sleep_score, hrv_ms, resting_hr.' };
  }

  const rows: WearableRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((s) => s.trim());
    const date = cols[dateIdx] ?? '';
    const hrv = Number(cols[hrvIdx]);
    const sleep = sleepIdx >= 0 ? Number(cols[sleepIdx]) : 0;
    const rhr = rhrIdx >= 0 ? Number(cols[rhrIdx]) : NaN;
    const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(new Date(date).getTime());
    if (!dateOk || !Number.isFinite(hrv) || (sleepIdx >= 0 && !Number.isFinite(sleep))) continue;
    rows.push({
      date,
      sleepScore: Number.isFinite(sleep) ? sleep : 0,
      hrvMs: hrv,
      rhr: Number.isFinite(rhr) ? rhr : 0,
    });
  }
  return rows.length > 0 ? { rows } : { rows: [], error: 'No valid rows found. Check date (YYYY-MM-DD) and numeric columns.' };
}

function loadWearableRows(): WearableRow[] {
  try {
    const raw = localStorage.getItem(WEARABLE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface AnalyticsScreenProps {
  logs: DoseLogEntry[];
  vials: Vial[];
  wellness: WellnessCheckIn;
  onAddPastDose: (entry: DoseLogEntry) => void;
}

const COMPOUND_HALF_LIFE_HOURS: Record<string, number> = {
  'BPC-157': 4,
  'BPC-157 (PM)': 4,
  'TB-500': 60,
  'GLP-1 Reference': 168,
};

export const AnalyticsScreen: React.FC<AnalyticsScreenProps> = ({
  logs,
  vials,
  wellness,
  onAddPastDose,
}) => {
  const [selectedCompound, setSelectedCompound] = useState<'BPC-157' | 'TB-500' | 'GLP-1 Reference'>('TB-500');
  const [showPastForm, setShowPastForm] = useState(false);
  const [pastVialId, setPastVialId] = useState(vials[0]?.id ?? '');
  const [pastAmount, setPastAmount] = useState(250);
  const [pastUnit, setPastUnit] = useState<DoseUnit>(vials[0]?.defaultDoseUnit ?? 'mcg');
  const [pastDate, setPastDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return localDateKey(d);
  });
  const [csvMessage, setCsvMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [wearableRows, setWearableRows] = useState<WearableRow[]>(loadWearableRows);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(WEARABLE_STORAGE_KEY, JSON.stringify(wearableRows));
    } catch {
      // Storage can be unavailable (private mode); wearable rows are optional.
    }
  }, [wearableRows]);

  const streakDays = useMemo(() => computeCurrentStreak(logs), [logs]);
  const adherence = useMemo(() => computeAdherence(logs), [logs]);
  const heatmapDays = useMemo(() => getRecentDays(logs, 28), [logs]);

  const relevantLogs = useMemo(
    () =>
      logs.filter(
        (l) => l.status === 'logged' && l.peptideName.startsWith(selectedCompound.split(' ')[0])
      ),
    [logs, selectedCompound]
  );

  const halfLifeHours = COMPOUND_HALF_LIFE_HOURS[selectedCompound] ?? 24;

  const curvePoints = useMemo(() => {
    const halfLife = COMPOUND_HALF_LIFE_HOURS[selectedCompound] ?? 24;
    const now = Date.now();
    const points: { hourOffset: number; level: number }[] = [];
    for (let h = -48; h <= 24; h += 2) {
      const t = now + h * 3600000;
      let total = 0;
      for (const s of relevantLogs) {
        const dtHours = (t - new Date(s.timestamp).getTime()) / 3600000;
        if (dtHours >= 0) total += Math.pow(0.5, dtHours / halfLife);
      }
      points.push({ hourOffset: h, level: total });
    }
    const maxLevel = Math.max(1, ...points.map((p) => p.level));
    return points.map((p) => ({ ...p, norm: p.level / maxLevel }));
  }, [relevantLogs, selectedCompound]);

  const svgPath = useMemo(() => {
    const w = 560;
    const h = 150;
    const padX = 16;
    const padY = 16;
    return curvePoints
      .map((pt, i) => {
        const x = padX + (i / (curvePoints.length - 1)) * (w - padX * 2);
        const y = h - padY - pt.norm * (h - padY * 2);
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [curvePoints]);

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = parseWearableCsv(String(reader.result || ''));
      if (result.error) {
        setCsvMessage({ tone: 'error', text: result.error });
        return;
      }
      setWearableRows(result.rows);
      setCsvMessage({ tone: 'ok', text: `Imported ${result.rows.length} wearable rows.` });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const loadSampleCsv = () => {
    const result = parseWearableCsv(SAMPLE_WEARABLE_CSV);
    setWearableRows(result.rows);
    setCsvMessage({ tone: 'ok', text: `Loaded ${result.rows.length} sample rows (illustrative data).` });
  };

  const handlePastSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const vial = vials.find((v) => v.id === pastVialId);
    if (!vial || !Number.isFinite(pastAmount) || pastAmount <= 0 || !pastDate) return;
    const calc = calculateReconstitution({
      vialMg: vial.totalMg,
      waterMl: vial.waterMl,
      doseAmount: pastAmount,
      doseUnit: pastUnit,
      syringeId: vial.syringeId,
    });
    const ts = new Date(`${pastDate}T12:00:00`);
    if (Number.isNaN(ts.getTime())) return;
    onAddPastDose({
      id: `log-past-${Date.now()}`,
      vialId: vial.id,
      peptideName: vial.name,
      doseAmount: pastAmount,
      doseUnit: pastUnit,
      drawUnits: Number(calc.drawUnits.toFixed(1)),
      drawMl: Number(calc.drawMl.toFixed(3)),
      timestamp: ts.toISOString(),
      status: 'logged',
    });
    setShowPastForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-600">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Current Streak</div>
            <div className="text-2xl font-mono-num font-bold text-slate-900">
              <AnimatedNumber value={streakDays} /> {streakDays === 1 ? 'day' : 'days'}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Logged vs Skipped</div>
            <div className="text-2xl font-mono-num font-bold text-slate-900">
              <AnimatedNumber value={adherence.adherencePct === null ? '—' : `${adherence.adherencePct}%`} />
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-teal-600">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Logged Entries</div>
            <div className="text-2xl font-mono-num font-bold text-slate-900">
              <AnimatedNumber value={adherence.loggedCount} />{' '}
              {adherence.loggedCount === 1 ? 'dose' : 'doses'}
            </div>
          </div>
        </div>
      </div>

      {/* Half-Life Modeled Curve */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-teal-600" />
              <h3 className="text-base font-semibold text-slate-900">
                Modeled Half-Life Activity Curve
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Illustrative exponential decay model (t½ = {halfLifeHours}h) built only from your logged
              entries for this compound
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/70 self-start">
            {(['BPC-157', 'TB-500', 'GLP-1 Reference'] as const).map((c) => (
              <button
                key={c}
                onClick={() => setSelectedCompound(c)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  selectedCompound === c
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {relevantLogs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center text-xs text-slate-500">
            No logged {selectedCompound} entries yet. Log a dose to see its modeled decay curve.
          </div>
        ) : (
          <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl p-4">
            <svg viewBox="0 0 560 165" className="w-full h-44 overflow-visible">
              {[30, 75, 120].map((y) => (
                <line key={y} x1="16" y1={y} x2="544" y2={y} stroke="#E2E8F0" strokeDasharray="4 4" />
              ))}
              <line x1="368" y1="12" x2="368" y2="145" stroke="#94A3B8" strokeDasharray="3 3" />
              <text x="368" y="160" textAnchor="middle" fontSize="10" fill="#475569" fontFamily="JetBrains Mono">
                NOW
              </text>
              <text x="16" y="160" fontSize="10" fill="#475569" fontFamily="JetBrains Mono">
                -48h
              </text>
              <text x="544" y="160" textAnchor="end" fontSize="10" fill="#475569" fontFamily="JetBrains Mono">
                +24h
              </text>
              <path
                d={svgPath}
                fill="none"
                stroke="#0D9488"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50 border border-slate-200/70 rounded-xl px-4 py-2.5">
          <span className="text-slate-600">
            Today&apos;s Recovery Snapshot:{' '}
            <strong className="text-slate-900 font-mono-num">
              Sleep {wellness.sleepScore}/10 · Energy {wellness.energyScore}/10
              {wellness.restingHr ? ` · RHR ${wellness.restingHr} bpm` : ''}
            </strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={loadSampleCsv}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
            >
              Load Sample CSV
            </button>
            <button
              onClick={() => csvInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              Import CSV
            </button>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvFile}
              className="hidden"
            />
          </div>
        </div>

        {csvMessage && (
          <div
            className={`text-xs rounded-lg px-3 py-2 border ${
              csvMessage.tone === 'ok'
                ? 'text-teal-800 bg-teal-50 border-teal-200'
                : 'text-rose-700 bg-rose-50 border-rose-200'
            }`}
          >
            {csvMessage.text}
          </div>
        )}

        {wearableRows.length > 0 && (
          <div className="rounded-xl border border-teal-200/80 bg-teal-50/50 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-teal-950">
                Wearable Recovery ({wearableRows.length} days)
              </span>
              <span className="font-mono-num text-[11px] text-teal-800">
                Avg HRV: {(wearableRows.reduce((a, b) => a + b.hrvMs, 0) / wearableRows.length).toFixed(0)} ms
                {' · '}Avg Sleep:{' '}
                {(wearableRows.reduce((a, b) => a + b.sleepScore, 0) / wearableRows.length).toFixed(0)}/100
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {wearableRows.slice(-7).map((r) => (
                <div key={r.date} className="bg-white border border-teal-100 rounded-lg p-1.5 text-center">
                  <div className="text-[9px] text-slate-500 font-mono-num">{r.date.slice(5)}</div>
                  <div className="text-xs font-mono-num font-bold text-teal-700">{r.hrvMs}ms</div>
                  <div className="text-[10px] font-mono-num text-slate-500">S:{r.sleepScore}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom 2-Col: Heatmap + Recent History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-teal-600" />
              <h3 className="text-sm font-semibold text-slate-900">28-Day Adherence</h3>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
              <span>Less</span>
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 border border-slate-300" />
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-200" />
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-500" />
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-700" />
              <span>More</span>
            </div>
          </div>

          {logs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
              <div className="text-xs font-medium text-slate-600">No doses logged in the last 28 days</div>
              <p className="text-[11px] text-slate-500 mt-1">
                Log a dose from the Today tab and it will appear here.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-7 gap-2 pt-1">
                {heatmapDays.map((cell) => {
                  const bg =
                    cell.logged >= 3
                      ? 'bg-teal-700 border-teal-700 text-white'
                      : cell.logged === 2
                        ? 'bg-teal-500 border-teal-500 text-white'
                        : cell.logged === 1
                          ? 'bg-teal-200 border-teal-300 text-teal-950'
                          : cell.skipped > 0
                            ? 'bg-rose-100 border-rose-300 text-rose-700'
                            : 'bg-slate-100 border-slate-200 text-slate-500';
                  const summary = `${cell.dayLabel}: ${cell.logged} logged, ${cell.skipped} skipped`;
                  return (
                    <div
                      key={cell.key}
                      tabIndex={0}
                      role="img"
                      aria-label={summary}
                      title={summary}
                      className={`h-8 rounded-lg border flex items-center justify-center text-[10px] font-mono-num font-semibold cursor-default transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1 ${bg}`}
                    >
                      {cell.logged > 0 ? cell.logged : cell.skipped > 0 ? '×' : '·'}
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500">
                Each square is one day (oldest to today). Number = logged doses; × = skipped only; · = no entry.
                Hover or focus a day for details.
              </p>
            </>
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Recent Dose History</h3>
            <button
              onClick={() => setShowPastForm(!showPastForm)}
              disabled={vials.length === 0}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Past Dose
            </button>
          </div>

          {showPastForm && vials.length > 0 && (
            <form
              onSubmit={handlePastSubmit}
              className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3"
            >
              <select
                value={pastVialId}
                onChange={(e) => {
                  const id = e.target.value;
                  setPastVialId(id);
                  const v = vials.find((x) => x.id === id);
                  if (v) {
                    setPastUnit(v.defaultDoseUnit);
                    setPastAmount(v.defaultDoseAmount);
                  }
                }}
                className="min-w-[110px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              >
                {vials.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <NumberInput
                value={pastAmount}
                min={0}
                onValueChange={setPastAmount}
                ariaLabel="Past dose amount"
                className="w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono-num"
              />
              <select
                value={pastUnit}
                onChange={(e) => setPastUnit(e.target.value as DoseUnit)}
                className="rounded-lg border border-slate-200 bg-white px-1.5 py-1.5 text-xs"
              >
                <option value="mcg">mcg</option>
                <option value="mg">mg</option>
                <option value="IU">IU</option>
              </select>
              <input
                type="date"
                value={pastDate}
                onChange={(e) => setPastDate(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono-num"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold cursor-pointer"
              >
                Save
              </button>
            </form>
          )}


          <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
            {logs.length === 0 && (
              <p className="text-xs text-slate-500 py-3">No dose entries yet.</p>
            )}
            {logs.map((log) => {
              const siteLabel = log.siteId
                ? INJECTION_SITES.find((s) => s.id === log.siteId)?.shortLabel ?? log.siteId
                : 'None';
              const ts = new Date(log.timestamp);
              return (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {log.peptideName} ·{' '}
                      <span className="font-mono-num">
                        {log.doseAmount} {log.doseUnit}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono-num">
                      {ts.toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · {log.drawUnits.toFixed(1)} U
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md font-medium text-[11px] ${
                      log.status === 'skipped'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {log.status === 'skipped' ? 'Skipped' : siteLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
