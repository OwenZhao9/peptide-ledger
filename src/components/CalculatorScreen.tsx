import React, { lazy, Suspense, useState } from 'react';
import { AlertCircle, Check, FlaskConical, Plus, ShieldAlert } from 'lucide-react';
import { calculateReconstitution, SYRINGE_SPECS } from '../data/constants';
import { createVial } from '../lib/vials';
import { DoseUnit, SyringeId, Vial } from '../types';
import { AnimatedNumber } from './AnimatedNumber';
import { NumberInput } from './NumberInput';
import { SyringeGauge } from './SyringeGauge';

const Syringe3D = lazy(() => import('./Syringe3D'));

interface CalculatorScreenProps {
  onSaveAsVial: (vial: Vial) => void;
}

const DOSE_PRESETS: { label: string; amount: number; unit: DoseUnit }[] = [
  { label: '100 mcg', amount: 100, unit: 'mcg' },
  { label: '250 mcg', amount: 250, unit: 'mcg' },
  { label: '500 mcg', amount: 500, unit: 'mcg' },
  { label: '1.0 mg', amount: 1.0, unit: 'mg' },
  { label: '2.5 mg', amount: 2.5, unit: 'mg' },
];

export const CalculatorScreen: React.FC<CalculatorScreenProps> = ({ onSaveAsVial }) => {
  const [peptideName, setPeptideName] = useState('BPC-157');
  const [vialMg, setVialMg] = useState<number>(5);
  const [waterMl, setWaterMl] = useState<number>(2);
  const [doseAmount, setDoseAmount] = useState<number>(250);
  const [doseUnit, setDoseUnit] = useState<DoseUnit>('mcg');
  const [syringeId, setSyringeId] = useState<SyringeId>('u100_1ml');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const calc = calculateReconstitution({
    vialMg,
    waterMl,
    doseAmount,
    doseUnit,
    syringeId,
  });

  const handleSave = () => {
    const cleanName = peptideName.trim() || 'Custom Compound';
    const newVial: Vial = createVial({
      name: cleanName,
      totalMg: vialMg,
      waterMl,
      defaultDoseAmount: doseAmount,
      defaultDoseUnit: doseUnit,
      syringeId,
    });
    onSaveAsVial(newVial);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 bg-teal-50 border border-teal-200/70 px-2 py-0.5 rounded-full">
            Precision Reconstitution Math
          </span>
          <h2 className="text-xl font-semibold text-slate-900 mt-1.5 tracking-tight">
            Reconstitution &amp; Syringe Draw Calculator
          </h2>
        </div>
        <div className="text-xs text-slate-500 max-w-xs">
          Pure mathematical unit conversion. Adjust vial mass, diluent volume, and syringe scale.
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Inputs */}
        <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Compound Label (for saving vial)
            </label>
            <input
              type="text"
              value={peptideName}
              onChange={(e) => setPeptideName(e.target.value)}
              placeholder="e.g. BPC-157, TB-500"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Vial Amount (mg)
              </label>
              <NumberInput
                value={vialMg}
                min={0.1}
                step={0.5}
                onValueChange={setVialMg}
                ariaLabel="Vial amount in mg"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-base font-mono-num font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
              />
              <div className="flex gap-1.5 mt-1.5">
                {[2, 5, 10, 15].map((mg) => (
                  <button
                    key={mg}
                    onClick={() => setVialMg(mg)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono-num font-medium border cursor-pointer ${
                      vialMg === mg
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {mg}mg
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Diluent Water (mL)
              </label>
              <NumberInput
                value={waterMl}
                min={0.1}
                step={0.5}
                onValueChange={setWaterMl}
                ariaLabel="Diluent water in mL"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-base font-mono-num font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
              />
              <div className="flex gap-1.5 mt-1.5">
                {[1, 2, 3, 5].map((ml) => (
                  <button
                    key={ml}
                    onClick={() => setWaterMl(ml)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono-num font-medium border cursor-pointer ${
                      waterMl === ml
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {ml}mL
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Target Dose + Unit Chips */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700">Target Dose</label>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200/70">
                {(['mcg', 'mg', 'IU'] as DoseUnit[]).map((u) => (
                  <button
                    key={u}
                    onClick={() => setDoseUnit(u)}
                    className={`px-2.5 py-0.5 rounded-md text-[11px] font-mono-num font-semibold transition-all cursor-pointer ${
                      doseUnit === u
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <NumberInput
              value={doseAmount}
              min={0}
              onValueChange={setDoseAmount}
              ariaLabel="Target dose amount"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-base font-mono-num font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {DOSE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => {
                    setDoseAmount(p.amount);
                    setDoseUnit(p.unit);
                  }}
                  className="px-2 py-0.5 rounded-md bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[11px] font-mono-num text-slate-700 cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
            {doseUnit === 'IU' && (
              <p className="text-[11px] text-amber-700 mt-1.5">
                Note: IU-to-mass ratios vary by compound (using 1 IU = 10 mcg reference scaling here; verify product label).
              </p>
            )}
          </div>

          {/* Syringe Type */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Syringe Barrel Scale
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(SYRINGE_SPECS) as SyringeId[]).map((id) => {
                const s = SYRINGE_SPECS[id];
                const active = syringeId === id;
                return (
                  <button
                    key={id}
                    onClick={() => setSyringeId(id)}
                    className={`px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-teal-600 bg-teal-50/70 text-teal-950 ring-1 ring-teal-600/30'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="text-xs font-semibold font-mono-num">{s.shortLabel}</div>
                    <div className="text-[10px] text-slate-500">
                      Max {s.maxUnits} units
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Graduated SVG Syringe & Readouts */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5">
            {/* Hero Numbers */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <span className="text-xs font-medium text-slate-500">
                  Required Syringe Draw
                </span>
                <div className="flex items-baseline gap-2.5 mt-1">
                  <span
                    className={`text-4xl sm:text-5xl font-mono-num font-bold tracking-tight ${
                      calc.exceedsSyringe ? 'text-rose-600' : 'text-teal-700'
                    }`}
                  >
                    <AnimatedNumber value={calc.drawUnits.toFixed(1)} />
                  </span>
                  <span className="text-lg font-semibold text-slate-700">units</span>
                </div>
              </div>

              <div className="sm:text-right">
                <div className="text-xs text-slate-500">Volume to draw</div>
                <div className="text-2xl font-mono-num font-semibold text-slate-900">
                  <AnimatedNumber value={calc.drawMl.toFixed(3)} /> mL
                </div>
              </div>
            </div>

            {/* Precision SVG Ruler */}
            <div className="bg-slate-50/90 border border-slate-200/80 rounded-2xl px-4 py-6">
              <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-500 mb-3">
                <span>Scale: {calc.spec.label}</span>
                <span>0 — {calc.spec.maxUnits} U</span>
              </div>
              <Suspense
                fallback={
                  <SyringeGauge spec={calc.spec} drawUnits={calc.drawUnits} drawMl={calc.drawMl} />
                }
              >
                <Syringe3D
                  maxUnits={calc.spec.maxUnits}
                  majorStep={calc.spec.majorStep}
                  minorStep={calc.spec.minorStep}
                  drawUnits={calc.drawUnits}
                  drawMl={calc.drawMl}
                  exceeds={calc.exceedsSyringe}
                  height={330}
                />
              </Suspense>
            </div>

            {/* Safety Alerts */}
            {calc.exceedsSyringe && (
              <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-rose-900 text-xs">
                <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Exceeds syringe capacity:</span>{' '}
                  {calc.drawUnits.toFixed(1)} units exceeds a {calc.spec.maxUnits}-unit barrel.
                  Use less diluent water or switch to a larger syringe.
                </div>
              </div>
            )}

            {calc.tooSmallToMeasure && !calc.exceedsSyringe && (
              <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-amber-900 text-xs">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Sub-1 unit draw warning:</span>{' '}
                  Drawing under 1 unit ({calc.drawUnits.toFixed(2)} U) is hard to read accurately.
                  Adding more diluent water increases draw volume for cleaner tick precision.
                </div>
              </div>
            )}

            {/* Derived Metrics Grid */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                <div className="text-[11px] text-slate-500">Concentration</div>
                <div className="text-base sm:text-lg font-mono-num font-bold text-slate-900 mt-0.5">
                  {calc.concentrationMgPerMl.toFixed(2)} <span className="text-xs font-medium text-slate-500">mg/mL</span>
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                <div className="text-[11px] text-slate-500">Doses / Vial</div>
                <div className="text-base sm:text-lg font-mono-num font-bold text-slate-900 mt-0.5">
                  {calc.dosesPerVial} <span className="text-xs font-medium text-slate-500">doses</span>
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                <div className="text-[11px] text-slate-500">Est. Duration (1x/d)</div>
                <div className="text-base sm:text-lg font-mono-num font-bold text-slate-900 mt-0.5">
                  {calc.dosesPerVial} <span className="text-xs font-medium text-slate-500">days</span>
                </div>
              </div>
            </div>

            {/* Save as Vial CTA */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <FlaskConical className="w-4 h-4 text-teal-600" />
                <span>Saves straight to local vial inventory</span>
              </div>
              <button
                onClick={handleSave}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                {savedSuccess ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    Saved to Stack!
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    Save as Active Vial
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
