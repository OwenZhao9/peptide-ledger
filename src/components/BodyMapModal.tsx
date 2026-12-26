import React, { useState } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { calculateReconstitution, INJECTION_SITES, SYRINGE_SPECS } from '../data/constants';
import { InjectionSiteId, ScheduledDose, Vial } from '../types';
import { Modal } from './Modal';
import { NumberInput } from './NumberInput';

interface BodyMapModalProps {
  dose: ScheduledDose;
  vial?: Vial;
  suggestedSite: InjectionSiteId;
  recentSites: InjectionSiteId[];
  onConfirm: (doseId: string, siteId: InjectionSiteId, actualAmount: number) => void;
  onSkip: (doseId: string) => void;
  onClose: () => void;
}

export const BodyMapModal: React.FC<BodyMapModalProps> = ({
  dose,
  vial,
  suggestedSite,
  recentSites,
  onConfirm,
  onSkip,
  onClose,
}) => {
  const suggestedInfo = INJECTION_SITES.find((s) => s.id === suggestedSite);
  const [viewSide, setViewSide] = useState<'front' | 'back'>(suggestedInfo?.side ?? 'front');
  const [selectedSite, setSelectedSite] = useState<InjectionSiteId>(suggestedSite);
  const [amount, setAmount] = useState<number>(dose.doseAmount);

  const selectedInfo = INJECTION_SITES.find((s) => s.id === selectedSite) || INJECTION_SITES[0];
  const visibleSites = INJECTION_SITES.filter((s) => s.side === viewSide);

  const liveCalc = vial
    ? calculateReconstitution({
        vialMg: vial.totalMg,
        waterMl: vial.waterMl,
        doseAmount: amount,
        doseUnit: dose.doseUnit,
        syringeId: dose.syringeId,
      })
    : null;
  const proportion = dose.doseAmount > 0 ? amount / dose.doseAmount : 0;
  const liveUnits = liveCalc ? liveCalc.drawUnits : dose.drawUnits * proportion;
  const liveMl = liveCalc ? liveCalc.drawMl : dose.drawMl * proportion;
  const exceeds = liveCalc
    ? liveCalc.exceedsSyringe
    : liveUnits > SYRINGE_SPECS[dose.syringeId].maxUnits;
  const canConfirm = Number.isFinite(amount) && amount > 0;
  const needsSideSwitch = suggestedInfo?.side === 'back' && viewSide !== 'back';

  return (
    <Modal
      onClose={onClose}
      align="sheet"
      labelledBy="body-map-title"
      className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto"
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: dose.color }} />
          <div>
            <h3 id="body-map-title" className="text-base font-semibold text-slate-900">
              Log {dose.peptideName}
            </h3>
            <p className="text-xs text-slate-500">
              Select site to log rotation &amp; deduct from active vial
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200/70">
            {(['front', 'back'] as const).map((side) => (
              <button
                key={side}
                onClick={() => setViewSide(side)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-all cursor-pointer ${
                  viewSide === side
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {side} view
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Suggested
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              Recent
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-slate-300" />
              Rested
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center bg-slate-50/70 border border-slate-200/80 rounded-xl p-3">
          <div className="relative flex justify-center">
            <svg viewBox="0 0 200 280" className="w-44 h-56 select-none">
              <g fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1.5">
                <circle cx="100" cy="30" r="18" />
                <rect x="92" y="47" width="16" height="12" rx="4" />
                <path d="M68,62 Q100,56 132,62 L140,110 L132,175 Q100,182 68,175 L60,110 Z" />
                <path d="M66,64 L44,125 L54,130 L70,84 Z" />
                <path d="M134,64 L156,125 L146,130 L130,84 Z" />
                <path d="M70,175 L64,264 L84,264 L96,180 Z" />
                <path d="M130,175 L136,264 L116,264 L104,180 Z" />
              </g>
              <line x1="100" y1="65" x2="100" y2="174" stroke="#CBD5E1" strokeDasharray="3 3" />

              {visibleSites.map((site) => {
                const isSelected = selectedSite === site.id;
                const isSuggested = suggestedSite === site.id;
                const isRecent = recentSites.includes(site.id);
                const dotFill = isSelected
                  ? '#0F172A'
                  : isSuggested
                    ? '#10B981'
                    : isRecent
                      ? '#F59E0B'
                      : '#94A3B8';
                return (
                  <g
                    key={site.id}
                    onClick={() => setSelectedSite(site.id)}
                    className="cursor-pointer"
                    role="button"
                    aria-label={site.label}
                  >
                    {isSuggested && <circle cx={site.x} cy={site.y} r={14} fill="#10B981" opacity={0.18} />}
                    {isSelected && (
                      <circle cx={site.x} cy={site.y} r={12} fill="none" stroke="#0D9488" strokeWidth={2.5} />
                    )}
                    <circle cx={site.x} cy={site.y} r={7.5} fill={dotFill} stroke="#FFFFFF" strokeWidth={2} />
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="space-y-3">
            <div className="rounded-lg bg-emerald-50/80 border border-emerald-200 px-3 py-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                <Sparkles className="w-3.5 h-3.5" />
                Selected Site
              </div>
              <div className="text-sm font-semibold text-slate-900 mt-0.5">{selectedInfo.label}</div>
              <div className="text-[11px] text-emerald-700 mt-0.5">
                {selectedSite === suggestedSite
                  ? 'Optimal rotation — rested longest'
                  : recentSites.includes(selectedSite)
                    ? 'Used recently — consider rotating'
                    : 'Rested zone ready for use'}
              </div>
            </div>

            {needsSideSwitch && (
              <button
                type="button"
                onClick={() => setViewSide('back')}
                className="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                Suggested site is on the back view — switch
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Amount ({dose.doseUnit})
                </label>
                <NumberInput
                  value={amount}
                  min={0}
                  onValueChange={setAmount}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-mono-num font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Syringe Draw
                </label>
                <div className="rounded-lg border border-slate-200 bg-slate-100/70 px-2.5 py-1.5 text-sm font-mono-num font-semibold text-teal-700">
                  {liveUnits.toFixed(1)} U
                </div>
              </div>
            </div>

            <p className="text-[11px] font-mono-num text-slate-500">
              Draw {liveMl.toFixed(3)} mL · {SYRINGE_SPECS[dose.syringeId].shortLabel}
              {vial ? ` · from ${vial.name}` : ''}
            </p>

            {exceeds && (
              <p className="text-[11px] font-medium text-rose-600">
                Exceeds this syringe's {SYRINGE_SPECS[dose.syringeId].maxUnits}-unit capacity.
              </p>
            )}

            <div className="flex flex-wrap gap-1.5">
              {visibleSites.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelectedSite(s.id)}
                  className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                    selectedSite === s.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {s.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 pt-1">
          <button
            onClick={() => onSkip(dose.id)}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Skip dose
          </button>
          <button
            onClick={() => onConfirm(dose.id, selectedSite, amount)}
            disabled={!canConfirm}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            Confirm &amp; Log Dose
          </button>
        </div>
      </div>
    </Modal>
  );
};
