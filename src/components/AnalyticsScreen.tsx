import React, { useMemo, useRef, useState } from 'react';
import { Activity, Calendar, CheckCircle2, Flame, Plus, Target, Upload } from 'lucide-react';
import { INJECTION_SITES } from '../data/constants';
import { DoseLogEntry, WellnessCheckIn } from '../types';

interface WearableRow {
  date: string;
  sleepScore: number;
  hrvMs: number;
  rhr: number;
}

const SAMPLE_WEARABLE_CSV = `date,sleep_score,hrv_ms,resting_hr
2026-12-21,78,52,58
2026-12-22,82,56,57
2026-12-23,74,49,60
2026-12-24,85,61,55
2026-12-25,88,64,54
2026-12-26,86,62,55
2026-12-27,89,67,53`;

function parseWearableCsv(csvText: string): WearableRow[] {
  const lines = csvText.trim().split(/\r?\n/);
  const rows: WearableRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((s) => s.trim());
    if (cols.length >= 4) {
      const sleepScore = Number(cols[1]);
      const hrvMs = Number(cols[2]);
      const rhr = Number(cols[3]);
      if (!Number.isNaN(sleepScore) && !Number.isNaN(hrvMs)) {
        rows.push({ date: cols[0], sleepScore, hrvMs, rhr: Number.isNaN(rhr) ? 56 : rhr });
      }
    }
  }
  return rows;
}

interface AnalyticsScreenProps {
  logs: DoseLogEntry[];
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
  wellness,
  onAddPastDose,
}) => {
  const [selectedCompound, setSelectedCompound] = useState<'BPC-157' | 'TB-500' | 'GLP-1 Reference'>('TB-500');
  const [showPastForm, setShowPastForm] = useState(false);
  const [pastName, setPastName] = useState('BPC-157');
  const [pastAmount, setPastAmount] = useState(250);
  const [wearableRows, setWearableRows] = useState<WearableRow[]>([]);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setWearableRows(parseWearableCsv(String(reader.result || '')));
    };
    reader.readAsText(file);
  };

  // Build 28-day adherence heatmap cells
  const heatmapDays = useMemo(() => {
    const cells: { dayLabel: string; count: number; missed?: boolean }[] = [];
    for (let i = 27; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const dayLogs = logs.filter((l) => l.timestamp.slice(0, 10) === key && l.status === 'logged');
      // Deterministic baseline pattern for earlier demo days + real logs for recent days
      const demoFallback = i > 3 ? ((i * 7) % 5 === 0 ? 0 : ((i + 1) % 3) + 1) : 0;
      const count = dayLogs.length > 0 ? dayLogs.length : demoFallback;
      cells.push({
        dayLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        count,
        missed: i > 0 && count === 0 && i % 9 === 0,
      });
    }
    return cells;
  }, [logs]);

  // Modeled exponential decay curve over 72 hours (0h to 72h)
  const curvePoints = useMemo(() => {
    const halfLife = COMPOUND_HALF_LIFE_HOURS[selectedCompound] ?? 24;
    const now = Date.now();
    const relevantLogs = logs.filter(
      (l) => l.status === 'logged' && l.peptideName.startsWith(selectedCompound.split(' ')[0])
    );

    const points: { hourOffset: number; level: number }[] = [];
    for (let h = -48; h <= 24; h += 2) {
      const t = now + h * 3600000;
      let total = 0;
      // Add modeled contribution from each logged dose + one reference baseline pulse if empty
      const sources =
        relevantLogs.length > 0
          ? relevantLogs
          : [
              {
                timestamp: new Date(now - 36 * 3600000).toISOString(),
                doseAmount: 1,
              },
            ];
      for (const s of sources) {
        const dtHours = (t - new Date(s.timestamp).getTime()) / 3600000;
        if (dtHours >= 0) {
          total += Math.pow(0.5, dtHours / halfLife);
        }
      }
      points.push({ hourOffset: h, level: total });
    }
    const maxLevel = Math.max(1, ...points.map((p) => p.level));
    return points.map((p) => ({
      ...p,
      norm: p.level / maxLevel,
    }));
  }, [logs, selectedCompound]);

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

  const handlePastSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddPastDose({
      id: `log-${Date.now()}`,
      vialId: 'vial-bpc',
      peptideName: pastName,
      doseAmount: pastAmount,
      doseUnit: 'mcg',
      drawUnits: 10,
      drawMl: 0.1,
      siteId: 'ab_ul',
      timestamp: new Date(Date.now() - 86400000).toISOString(),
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
            <div className="text-2xl font-mono-num font-bold text-slate-900">6 days</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500">On-Time Adherence</div>
            <div className="text-2xl font-mono-num font-bold text-slate-900">93%</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-teal-600">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Logged Entries</div>
            <div className="text-2xl font-mono-num font-bold text-slate-900">
              {18 + logs.length} doses
            </div>
          </div>
        </div>
      </div>

      {/* Half-Life Modeled Curve + Wellness Overlay */}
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
              Mathematical exponential decay model (t½ = {COMPOUND_HALF_LIFE_HOURS[selectedCompound]}h) paired with today&apos;s wellness check-in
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

        <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl p-4">
          <svg viewBox="0 0 560 165" className="w-full h-44 overflow-visible">
            {/* Gridlines */}
            {[30, 75, 120].map((y) => (
              <line
                key={y}
                x1="16"
                y1={y}
                x2="544"
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="4 4"
              />
            ))}
            {/* "Now" vertical marker at 48h/72h = x=368 */}
            <line x1="368" y1="12" x2="368" y2="145" stroke="#94A3B8" strokeDasharray="3 3" />
            <text x="368" y="158" textAnchor="middle" fontSize="10" fill="#64748B" fontFamily="JetBrains Mono">
              NOW
            </text>
            <text x="16" y="158" fontSize="10" fill="#94A3B8" fontFamily="JetBrains Mono">
              -48h
            </text>
            <text x="544" y="158" textAnchor="end" fontSize="10" fill="#94A3B8" fontFamily="JetBrains Mono">
              +24h
            </text>

            {/* Decay Curve */}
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
              onClick={() => setWearableRows(parseWearableCsv(SAMPLE_WEARABLE_CSV))}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
            >
              Load Sample Wearable CSV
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

        {wearableRows.length > 0 && (
          <div className="rounded-xl border border-teal-200/80 bg-teal-50/50 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-teal-950">
                Imported Wearable Recovery ({wearableRows.length} days)
              </span>
              <span className="font-mono-num text-[11px] text-teal-800">
                Avg HRV:{' '}
                {(
                  wearableRows.reduce((a, b) => a + b.hrvMs, 0) / wearableRows.length
                ).toFixed(0)}{' '}
                ms · Avg Sleep:{' '}
                {(
                  wearableRows.reduce((a, b) => a + b.sleepScore, 0) / wearableRows.length
                ).toFixed(0)}
                /100
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {wearableRows.slice(-7).map((r) => (
                <div
                  key={r.date}
                  className="bg-white border border-teal-100 rounded-lg p-1.5 text-center"
                >
                  <div className="text-[9px] text-slate-400 font-mono-num">{r.date.slice(5)}</div>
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
            <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
              <span>Less</span>
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-100 border border-slate-200" />
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-200" />
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-500" />
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-700" />
              <span>More</span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 pt-1">
            {heatmapDays.map((cell, idx) => {
              const bg = cell.missed
                ? 'bg-rose-100 border-rose-300 text-rose-700'
                : cell.count >= 3
                  ? 'bg-teal-700 border-teal-700 text-white'
                  : cell.count === 2
                    ? 'bg-teal-500 border-teal-500 text-white'
                    : cell.count === 1
                      ? 'bg-teal-200 border-teal-300 text-teal-950'
                      : 'bg-slate-100 border-slate-200 text-slate-400';
              return (
                <div
                  key={idx}
                  title={`${cell.dayLabel}: ${cell.count} logged`}
                  className={`h-8 rounded-lg border flex items-center justify-center text-[10px] font-mono-num font-semibold ${bg}`}
                >
                  {cell.count > 0 ? cell.count : cell.missed ? '×' : '·'}
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Recent Dose History</h3>
            <button
              onClick={() => setShowPastForm(!showPastForm)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Past Dose
            </button>
          </div>

          {showPastForm && (
            <form
              onSubmit={handlePastSubmit}
              className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3"
            >
              <input
                type="text"
                value={pastName}
                onChange={(e) => setPastName(e.target.value)}
                className="flex-1 min-w-[120px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                placeholder="Compound"
              />
              <input
                type="number"
                value={pastAmount}
                onChange={(e) => setPastAmount(Number(e.target.value))}
                className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono-num"
              />
              <span className="text-xs text-slate-500">mcg (yesterday)</span>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold cursor-pointer"
              >
                Save
              </button>
            </form>
          )}

          <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
            {logs.map((log) => {
              const siteLabel =
                INJECTION_SITES.find((s) => s.id === log.siteId)?.shortLabel ?? log.siteId;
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
                      {new Date(log.timestamp).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · {log.drawUnits.toFixed(1)} U
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium text-[11px]">
                    {siteLabel}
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
