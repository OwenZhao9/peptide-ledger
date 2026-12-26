import React, { useState } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { INJECTION_SITES } from '../data/constants';
import { InjectionSiteId, ScheduledDose } from '../types';

interface BodyMapModalProps {
  dose: ScheduledDose;
  suggestedSite: InjectionSiteId;
  recentSites: InjectionSiteId[];
  onConfirm: (doseId: string, siteId: InjectionSiteId, actualAmount: number) => void;
  onSkip: (doseId: string) => void;
  onClose: () => void;
}

export const BodyMapModal: React.FC<BodyMapModalProps> = ({
  dose,
  suggestedSite,
  recentSites,
  onConfirm,
  onSkip,
  onClose,
}) => {
  const [viewSide, setViewSide] = useState<'front' | 'back'>('front');
  const [selectedSite, setSelectedSite] = useState<InjectionSiteId>(suggestedSite);
  const [amount, setAmount] = useState<number>(dose.doseAmount);

  const selectedInfo = INJECTION_SITES.find((s) => s.id === selectedSite) || INJECTION_SITES[0];
  const visibleSites = INJECTION_SITES.filter((s) => s.side === viewSide);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-[2px] p-0 sm:p-4">
      <div className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: dose.color }}
            />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Log {dose.peptideName}
              </h3>
              <p className="text-xs text-slate-500">
                Select site to log rotation &amp; deduct from active vial
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Front / Back Toggle + Legend */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200/70">
              {(['front', 'back'] as const).map((side) => (
                <button
                  key={side}
                  onClick={() => setViewSide(side)}
                  className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-all ${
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

          {/* Anatomical SVG + Selection Panel */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center bg-slate-50/70 border border-slate-200/80 rounded-xl p-3">
            <div className="relative flex justify-center">
              <svg viewBox="0 0 200 280" className="w-44 h-56 select-none">
                {/* Clean Anatomical Silhouette */}
                <g fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1.5">
                  {/* Head & Neck */}
                  <circle cx="100" cy="30" r="18" />
                  <rect x="92" y="47" width="16" height="12" rx="4" />
                  {/* Torso */}
                  <path d="M68,62 Q100,56 132,62 L140,110 L132,175 Q100,182 68,175 L60,110 Z" />
                  {/* Arms */}
                  <path d="M66,64 L44,125 L54,130 L70,84 Z" />
                  <path d="M134,64 L156,125 L146,130 L130,84 Z" />
                  {/* Legs */}
                  <path d="M70,175 L64,264 L84,264 L96,180 Z" />
                  <path d="M130,175 L136,264 L116,264 L104,180 Z" />
                </g>

                {/* Centerline reference */}
                <line
                  x1="100"
                  y1="65"
                  x2="100"
                  y2="174"
                  stroke="#CBD5E1"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />

                {/* Clickable Zones */}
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
                      className="cursor-pointer group"
                    >
                      {isSuggested && (
                        <circle
                          cx={site.x}
                          cy={site.y}
                          r={14}
                          fill="#10B981"
                          opacity={0.18}
                        />
                      )}
                      {isSelected && (
                        <circle
                          cx={site.x}
                          cy={site.y}
                          r={12}
                          fill="none"
                          stroke="#0D9488"
                          strokeWidth={2.5}
                        />
                      )}
                      <circle
                        cx={site.x}
                        cy={site.y}
                        r={7.5}
                        fill={dotFill}
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Right: Site Details + Dose Adjustment */}
            <div className="space-y-3">
              <div className="rounded-lg bg-emerald-50/80 border border-emerald-200 px-3 py-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                  <Sparkles className="w-3.5 h-3.5" />
                  Selected Site
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5">
                  {selectedInfo.label}
                </div>
                <div className="text-[11px] text-emerald-700 mt-0.5">
                  {selectedSite === suggestedSite
                    ? 'Optimal rotation — rested longest'
                    : recentSites.includes(selectedSite)
                      ? 'Used recently — consider rotating'
                      : 'Rested zone ready for use'}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Amount ({dose.doseUnit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-mono-num font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Syringe Draw
                  </label>
                  <div className="rounded-lg border border-slate-200 bg-slate-100/70 px-2.5 py-1.5 text-sm font-mono-num font-semibold text-teal-700">
                    {dose.drawUnits.toFixed(1)} U
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {visibleSites.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSelectedSite(s.id)}
                    className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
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

          {/* Actions */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              onClick={() => onSkip(dose.id)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Skip dose
            </button>
            <button
              onClick={() => onConfirm(dose.id, selectedSite, amount)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              <Check className="w-4 h-4" />
              Confirm &amp; Log Dose
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
