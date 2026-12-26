import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  HeartPulse,
  Moon,
  Plus,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { calculateReconstitution, daysSince, localDateKey, SYRINGE_SPECS } from '../data/constants';
import { getRecentDays } from '../lib/stats';
import { DoseLogEntry, DoseUnit, ScheduledDose, Vial, WellnessCheckIn } from '../types';
import { AnimatedNumber } from './AnimatedNumber';
import { NumberInput } from './NumberInput';
import { SyringeGauge } from './SyringeGauge';

interface TodayScreenProps {
  vials: Vial[];
  schedule: ScheduledDose[];
  logs: DoseLogEntry[];
  wellness: WellnessCheckIn;
  onOpenLogModal: (dose: ScheduledDose) => void;
  onSnoozeDose: (doseId: string) => void;
  onSkipDose: (doseId: string) => void;
  onAddSchedule: (item: ScheduledDose) => void;
  onUpdateWellness: (next: WellnessCheckIn) => void;
}

export const TodayScreen: React.FC<TodayScreenProps> = ({
  vials,
  schedule,
  logs,
  wellness,
  onOpenLogModal,
  onSnoozeDose,
  onSkipDose,
  onAddSchedule,
  onUpdateWellness,
}) => {
  const [savedToast, setSavedToast] = useState(false);
  const [showAddSchedule, setShowAddSchedule] = useState(false);
  const [schVialId, setSchVialId] = useState(vials[0]?.id ?? '');
  const [schTime, setSchTime] = useState('08:00 AM');
  const [schDose, setSchDose] = useState(vials[0]?.defaultDoseAmount ?? 250);
  const [schUnit, setSchUnit] = useState<DoseUnit>(vials[0]?.defaultDoseUnit ?? 'mcg');
  const [schFreq, setSchFreq] = useState('Daily');
  const [schError, setSchError] = useState('');

  const activeVial = vials.find((x) => x.id === schVialId) ?? vials[0];

  const handleCreateSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVial) return;
    if (!Number.isFinite(schDose) || schDose <= 0) {
      setSchError('Enter a dose amount greater than zero.');
      return;
    }
    if (!schTime.trim()) {
      setSchError('Enter a time label.');
      return;
    }
    const calc = calculateReconstitution({
      vialMg: activeVial.totalMg,
      waterMl: activeVial.waterMl,
      doseAmount: schDose,
      doseUnit: schUnit,
      syringeId: activeVial.syringeId,
    });
    onAddSchedule({
      id: `sch-${Date.now()}`,
      vialId: activeVial.id,
      peptideName: activeVial.name,
      shortCode: activeVial.shortCode,
      color: activeVial.color,
      timeLabel: schTime.trim(),
      countdownText: `Scheduled · ${schFreq}`,
      frequency: schFreq,
      doseAmount: schDose,
      doseUnit: schUnit,
      drawUnits: Number(calc.drawUnits.toFixed(1)),
      drawMl: Number(calc.drawMl.toFixed(3)),
      syringeId: activeVial.syringeId,
      status: 'upcoming',
    });
    setSchError('');
    setShowAddSchedule(false);
  };

  const todayKey = localDateKey(new Date());
  // Show today's and overdue items only; future recurring occurrences wait for their due date.
  const todaysSchedule = schedule.filter((s) => !s.dueDate || s.dueDate <= todayKey);
  const nextDose = todaysSchedule.find((d) => d.status === 'upcoming' || d.status === 'snoozed');
  const completedCount = todaysSchedule.filter((d) => d.status === 'logged').length;

  // Dynamic vial alerts (low remaining < 30% OR reconstituted >= 21 days)
  const alertVials = vials.filter(
    (v) => v.remainingMg / v.totalMg <= 0.3 || daysSince(v.reconstitutedDate) >= 21
  );

  const weekDays = getRecentDays(logs, 7);

  const handleSaveWellness = () => {
    onUpdateWellness({ ...wellness, date: todayKey });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Header + 7-Day Adherence Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 bg-teal-50 border border-teal-200/70 px-2 py-0.5 rounded-full">
              Today · Protocol Overview
            </span>
            <span className="text-xs text-slate-500 font-mono-num">
              {new Date().toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              })}
            </span>
          </div>
          <h2 className="text-xl font-semibold text-slate-900 mt-1.5 tracking-tight">
            {completedCount} of {todaysSchedule.length} scheduled items logged
          </h2>
        </div>

        {/* 7-day strip */}
        <div className="flex flex-col gap-1.5 self-start sm:self-center">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
            {weekDays.map((day) => {
              const done = day.logged > 0;
              const isToday = day.key === todayKey;
              const summary = `${day.dayLabel}: ${day.logged} logged, ${day.skipped} skipped${isToday ? ' (today)' : ''}`;
              return (
                <div
                  key={day.key}
                  tabIndex={0}
                  role="img"
                  aria-label={summary}
                  title={summary}
                  className="flex flex-col items-center gap-1 w-7 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  <span className="text-[10px] font-medium text-slate-500">{day.weekdayLabel}</span>
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold transition-colors ${
                      done
                        ? 'bg-teal-600 text-white'
                        : isToday
                          ? 'border-2 border-teal-600 text-teal-700 bg-teal-50'
                          : day.skipped > 0
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {done ? <Check className="w-3.5 h-3.5" /> : day.skipped > 0 ? '×' : '·'}
                  </div>
                </div>
              );
            })}
          </div>
          <span className="text-[10px] text-slate-500 px-1">
            {weekDays.some((d) => d.logged > 0)
              ? 'Last 7 days · ✓ logged · × skipped · · no entry'
              : 'No doses logged in the last 7 days yet'}
          </span>
        </div>
      </div>

      {/* Low Supply / 28-Day Stability Banner */}
      {alertVials.length > 0 && (
        <div className="bg-amber-50/90 border border-amber-200 rounded-xl px-4 py-3 text-amber-900 space-y-2">
          {alertVials.map((v) => {
            const isOld = daysSince(v.reconstitutedDate) >= 21;
            const isLow = v.remainingMg / v.totalMg <= 0.3;
            return (
              <div key={v.id} className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    <span className="font-semibold">{v.name}</span>
                    {v.lotNumber ? ` (${v.lotNumber})` : ''}:{' '}
                    <span className="font-mono-num font-medium">
                      {v.remainingMg.toFixed(2)} / {v.totalMg} mg
                    </span>{' '}
                    left · Mixed {daysSince(v.reconstitutedDate)}d ago
                  </span>
                </div>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 shrink-0">
                  {isOld && isLow ? 'Low + 28d window' : isOld ? '28d window' : 'Low supply'}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Main 2-Column Grid on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Next Dose Focus + Schedule */}
        <div className="lg:col-span-7 space-y-5">
          {/* Next Dose Hero Card */}
          {nextDose ? (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs relative overflow-hidden">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <Clock className="w-3.5 h-3.5 text-teal-600" />
                      Next Scheduled
                    </span>
                    <span className="text-[11px] font-mono-num font-medium px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200/70">
                      {nextDose.status === 'snoozed' ? 'Snoozed +30m' : nextDose.countdownText}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2.5 mt-2">
                    <h3 className="text-2xl font-bold text-slate-900 tracking-tight">
                      {nextDose.peptideName}
                    </h3>
                    <span className="text-sm font-mono-num font-medium text-slate-500">
                      {nextDose.doseAmount} {nextDose.doseUnit} · {nextDose.timeLabel}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-2xl font-mono-num font-bold text-teal-700 leading-none">
                    <AnimatedNumber value={nextDose.drawUnits.toFixed(1)} />{' '}
                    <span className="text-sm font-semibold">units</span>
                  </div>
                  <div className="text-xs font-mono-num text-slate-500 mt-1">
                    Draw {nextDose.drawMl.toFixed(2)} mL ({SYRINGE_SPECS[nextDose.syringeId].shortLabel})
                  </div>
                </div>
              </div>

              {/* Compact Visual Syringe */}
              <div className="mt-4 bg-slate-50/80 border border-slate-200/70 rounded-xl px-3 py-2.5">
                <SyringeGauge
                  spec={SYRINGE_SPECS[nextDose.syringeId]}
                  drawUnits={nextDose.drawUnits}
                  drawMl={nextDose.drawMl}
                  compact
                />
              </div>

              {/* Actions */}
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => onOpenLogModal(nextDose)}
                  className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Log Dose &amp; Site
                </button>
                <button
                  onClick={() => onSnoozeDose(nextDose.id)}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  Snooze 30m
                </button>
                <button
                  onClick={() => onSkipDose(nextDose.id)}
                  className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                  aria-label="Skip dose"
                  title="Skip dose"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-6 text-center">
              <Sparkles className="w-6 h-6 text-emerald-600 mx-auto mb-2" />
              <div className="text-base font-semibold text-emerald-950">
                All scheduled doses for today are complete
              </div>
              <p className="text-xs text-emerald-700 mt-1">
                Vial inventories and site rotation history are up to date locally.
              </p>
            </div>
          )}

          {/* Daily Schedule Checklist */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900">Daily Schedule</h3>
                <span className="text-xs font-mono-num text-slate-500">
                  {completedCount}/{todaysSchedule.length} done
                </span>
              </div>
              {vials.length > 0 && (
                <button
                  onClick={() => setShowAddSchedule(!showAddSchedule)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Schedule
                </button>
              )}
            </div>

            {showAddSchedule && (
              <form
                onSubmit={handleCreateSchedule}
                className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2"
              >
                <select
                  value={activeVial?.id ?? ''}
                  onChange={(e) => {
                    const v = vials.find((x) => x.id === e.target.value);
                    setSchVialId(e.target.value);
                    if (v) {
                      setSchDose(v.defaultDoseAmount);
                      setSchUnit(v.defaultDoseUnit);
                    }
                  }}
                  className="col-span-2 sm:col-span-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                >
                  {vials.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={schTime}
                  onChange={(e) => setSchTime(e.target.value)}
                  placeholder="08:00 AM"
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono-num"
                />
                <div className="flex gap-1">
                  <NumberInput
                    value={schDose}
                    min={0}
                    onValueChange={setSchDose}
                    ariaLabel="Scheduled dose amount"
                    className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono-num"
                  />
                  <select
                    value={schUnit}
                    onChange={(e) => setSchUnit(e.target.value as DoseUnit)}
                    className="rounded-lg border border-slate-200 bg-white px-1.5 py-1.5 text-xs"
                  >
                    <option value="mcg">mcg</option>
                    <option value="mg">mg</option>
                    <option value="IU">IU</option>
                  </select>
                </div>
                <div className="flex gap-1">
                  <select
                    value={schFreq}
                    onChange={(e) => setSchFreq(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="Daily">Daily</option>
                    <option value="Every 2d">Every 2d</option>
                    <option value="Every 3d">Every 3d</option>
                    <option value="Weekly">Weekly</option>
                  </select>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
                {schError && (
                  <p className="col-span-2 sm:col-span-4 text-[11px] font-medium text-rose-600">
                    {schError}
                  </p>
                )}
              </form>
            )}

            <div className="divide-y divide-slate-100">
              {todaysSchedule.map((item) => {
                const isDone = item.status === 'logged';
                const isSkipped = item.status === 'skipped';
                return (
                  <div
                    key={item.id}
                    className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-[11px] font-mono-num font-bold text-white shrink-0"
                        style={{
                          backgroundColor: isSkipped ? '#94A3B8' : item.color,
                          opacity: isDone ? 0.55 : 1,
                        }}
                      >
                        {item.shortCode}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-medium truncate ${
                            isDone || isSkipped ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {item.peptideName} ·{' '}
                          <span className="font-mono-num">
                            {item.doseAmount} {item.doseUnit}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 font-mono-num">
                          {item.timeLabel} · {item.drawUnits.toFixed(1)} units ({item.drawMl.toFixed(2)} mL)
                          {item.loggedAt ? ` · Logged ${item.loggedAt}` : ''}
                        </div>
                      </div>
                    </div>

                    {isDone ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        Logged
                      </span>
                    ) : isSkipped ? (
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 text-xs font-medium shrink-0">
                        Skipped
                      </span>
                    ) : (
                      <button
                        onClick={() => onOpenLogModal(item)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-teal-500 hover:text-teal-700 text-xs font-semibold text-slate-700 transition-colors shrink-0 cursor-pointer"
                      >
                        Log
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Quick Wellness Check-in & Active Vial Snapshot */}
        <div className="lg:col-span-5 space-y-5">
          {/* Wellness Check-in */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Daily Wellness Check-In</h3>
                <p className="text-xs text-slate-500">
                  Correlate subjective recovery with protocol timeline
                </p>
              </div>
              {savedToast && (
                <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                  Saved locally
                </span>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <Moon className="w-3.5 h-3.5 text-indigo-500" />
                    Sleep Quality
                  </span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {wellness.sleepScore}/10
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={wellness.sleepScore}
                  onChange={(e) =>
                    onUpdateWellness({ ...wellness, sleepScore: Number(e.target.value) })
                  }
                  className="w-full accent-teal-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    Energy &amp; Recovery
                  </span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {wellness.energyScore}/10
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={wellness.energyScore}
                  onChange={(e) =>
                    onUpdateWellness({ ...wellness, energyScore: Number(e.target.value) })
                  }
                  className="w-full accent-teal-600 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <HeartPulse className="w-3.5 h-3.5 text-rose-500" />
                  Resting HR (optional)
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    value={wellness.restingHr ?? ''}
                    onChange={(e) =>
                      onUpdateWellness({
                        ...wellness,
                        restingHr: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    placeholder="56"
                    className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-right text-xs font-mono-num font-semibold text-slate-900 focus:outline-none focus:border-teal-500"
                  />
                  <span className="text-xs text-slate-500">bpm</span>
                </div>
              </div>

              <div>
                <textarea
                  rows={2}
                  value={wellness.notes}
                  onChange={(e) => onUpdateWellness({ ...wellness, notes: e.target.value })}
                  placeholder="Optional observation (e.g., training load, soreness, sleep timing)..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-500"
                />
              </div>

              <button
                onClick={handleSaveWellness}
                className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Save Check-In
              </button>
            </div>
          </div>

          {/* Active Vials Mini Snapshot */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Active Vials Snapshot</h3>
              <span className="text-[11px] font-mono-num text-slate-500">
                {vials.length} active
              </span>
            </div>

            <div className="space-y-2.5">
              {vials.map((v) => {
                const pct = Math.max(0, Math.min(100, (v.remainingMg / v.totalMg) * 100));
                const age = daysSince(v.reconstitutedDate);
                return (
                  <div
                    key={v.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: v.color }}
                        />
                        <span className="font-semibold text-slate-900">{v.name}</span>
                        {v.coaVerified && (
                          <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                            {v.coaPurity}
                          </span>
                        )}
                      </div>
                      <span className="font-mono-num font-medium text-slate-700">
                        <AnimatedNumber value={v.remainingMg.toFixed(2)} />/{v.totalMg} mg
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: v.color }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono-num">
                      <span>{v.lotNumber}</span>
                      <span className={age >= 21 ? 'text-amber-700 font-semibold' : ''}>
                        Mixed {age}d ago · exp {v.expDate}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
