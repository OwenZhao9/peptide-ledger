import React, { useState } from 'react';
import {
  AlertTriangle,
  FileCheck2,
  FlaskConical,
  Gavel,
  Package,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { daysSince } from '../data/constants';
import type { CoaPatch } from '../lib/useLedger';
import { createVial } from '../lib/vials';
import { CoaResult, UnopenedVial, Vial } from '../types';
import { Modal } from './Modal';
import { NumberInput } from './NumberInput';

interface StackScreenProps {
  vials: Vial[];
  unopened: UnopenedVial[];
  onAddVial: (vial: Vial) => void;
  onDeleteVial: (id: string) => void;
  onUpdateVialCoa: (id: string, patch: CoaPatch) => void;
  onActivateUnopened: (unopenedId: string, waterMl: number) => void;
}

const COA_RESULT_LABEL: Record<CoaResult, string> = {
  pass: 'Pass',
  fail: 'Fail',
  'not-tested': 'Not tested',
};

function resultClass(result: CoaResult | undefined): string {
  if (result === 'pass') return 'font-semibold text-emerald-700';
  if (result === 'fail') return 'font-semibold text-rose-700';
  return 'text-slate-500';
}

export const StackScreen: React.FC<StackScreenProps> = ({
  vials,
  unopened,
  onAddVial,
  onDeleteVial,
  onUpdateVialCoa,
  onActivateUnopened,
}) => {
  const [editingCoaVial, setEditingCoaVial] = useState<Vial | null>(null);
  const [coaPurityInput, setCoaPurityInput] = useState('');
  const [coaLabInput, setCoaLabInput] = useState('');
  const [coaVerifiedInput, setCoaVerifiedInput] = useState(false);
  const [coaEndotoxinInput, setCoaEndotoxinInput] = useState<CoaResult>('not-tested');
  const [coaHeavyMetalsInput, setCoaHeavyMetalsInput] = useState<CoaResult>('not-tested');

  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMg, setNewMg] = useState(5);
  const [newWater, setNewWater] = useState(2);
  const [newLot, setNewLot] = useState('');
  const [newExp, setNewExp] = useState('');
  const [mixingUnopened, setMixingUnopened] = useState<UnopenedVial | null>(null);
  const [mixWaterMl, setMixWaterMl] = useState(2);

  // Optional Kleros COA Bond & Dispute Preview State (honestly labeled)
  const [klerosStatus, setKlerosStatus] = useState<'staked' | 'disputed' | 'slashed' | 'valid'>('staked');
  const [agentRep, setAgentRep] = useState<number>(12);
  const [bondUsdc, setBondUsdc] = useState<number>(500);
  const [challengeReason, setChallengeReason] = useState('Blind HPLC purity test measured 81.4% vs claimed 99.4%');

  const openCoaModal = (v: Vial) => {
    setEditingCoaVial(v);
    setCoaPurityInput(v.coaPurity || '');
    setCoaLabInput(v.coaLab || '');
    setCoaVerifiedInput(v.coaVerified ?? false);
    setCoaEndotoxinInput(v.coaEndotoxin ?? 'not-tested');
    setCoaHeavyMetalsInput(v.coaHeavyMetals ?? 'not-tested');
  };

  const handleSaveCoa = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCoaVial) return;
    onUpdateVialCoa(editingCoaVial.id, {
      purity: coaPurityInput,
      lab: coaLabInput,
      verified: coaVerifiedInput,
      endotoxin: coaEndotoxinInput,
      heavyMetals: coaHeavyMetalsInput,
    });
    setEditingCoaVial(null);
  };

  const handleCreateVial = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim() || 'Custom Peptide';
    onAddVial(
      createVial({
        name: clean,
        totalMg: newMg,
        waterMl: newWater,
        lotNumber: newLot,
        expDate: newExp,
      })
    );
    setNewName('');
    setNewLot('');
    setShowAddModal(false);
  };

  const totalUnopenedCount = unopened.reduce((sum, u) => sum + u.quantity, 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 bg-teal-50 border border-teal-200/70 px-2 py-0.5 rounded-full">
            Inventory &amp; Quality Ledger
          </span>
          <h2 className="text-xl font-semibold text-slate-900 mt-1.5 tracking-tight">
            {vials.length} active vials · {totalUnopenedCount} unopened backup
          </h2>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors self-start sm:self-center cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Active Vial
        </button>
      </div>

      {/* Active Vials Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {vials.map((v) => {
          const pct = Math.max(0, Math.min(100, (v.remainingMg / v.totalMg) * 100));
          const age = daysSince(v.reconstitutedDate);
          const daysLeftWindow = Math.max(0, 28 - age);
          const isOld = age >= 21;
          const isLow = pct <= 30;
          const conc = v.totalMg / Math.max(0.1, v.waterMl);

          return (
            <div
              key={v.id}
              className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                {/* Top Row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-mono-num font-bold text-white shrink-0"
                      style={{ backgroundColor: v.color }}
                    >
                      {v.shortCode}
                    </span>
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 leading-tight">
                        {v.name}
                      </h3>
                      <div className="text-[11px] font-mono-num text-slate-500">
                        {conc.toFixed(2)} mg/mL · {v.waterMl} mL water
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => onDeleteVial(v.id)}
                    className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    title="Delete vial"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Fill Gauge */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Remaining</span>
                    <span className="font-mono-num font-semibold text-slate-900">
                      {v.remainingMg.toFixed(2)} / {v.totalMg} mg ({pct.toFixed(0)}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200/60">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: isLow ? '#D97706' : v.color }}
                    />
                  </div>
                </div>

                {/* Lot & 28-Day Cold Storage Window */}
                <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 border border-slate-200/70 rounded-xl p-2.5">
                  <div>
                    <div className="text-slate-400">Batch / Lot</div>
                    <div className="font-mono-num font-semibold text-slate-800 mt-0.5">
                      {v.lotNumber}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">28d Cold Window</div>
                    <div
                      className={`font-mono-num font-semibold mt-0.5 ${
                        isOld ? 'text-amber-600' : 'text-slate-800'
                      }`}
                    >
                      {daysLeftWindow}d left (exp {v.expDate})
                    </div>
                  </div>
                </div>

                {/* COA Quality Card */}
                <div
                  className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                    v.coaVerified
                      ? 'bg-emerald-50/70 border-emerald-200/80'
                      : 'bg-slate-50 border-slate-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                      {v.coaVerified ? (
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <FileCheck2 className="w-4 h-4 text-slate-400" />
                      )}
                      COA Quality Record
                    </span>
                    <button
                      onClick={() => openCoaModal(v)}
                      className="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer"
                    >
                      {v.coaVerified ? 'Edit COA' : '+ Attach COA'}
                    </button>
                  </div>

                  {v.coaVerified ? (
                    <div className="space-y-1 text-[11px] text-emerald-900">
                      <div className="flex items-center justify-between font-mono-num">
                        <span>Purity:</span>
                        <span className="font-bold">{v.coaPurity || '—'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Lab:</span>
                        <span className="font-medium truncate max-w-[160px]">{v.coaLab || '—'}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span>Endotoxin</span>
                        <span className={resultClass(v.coaEndotoxin)}>
                          {COA_RESULT_LABEL[v.coaEndotoxin ?? 'not-tested']}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span>Heavy metals</span>
                        <span className={resultClass(v.coaHeavyMetals)}>
                          {COA_RESULT_LABEL[v.coaHeavyMetals ?? 'not-tested']}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      No lab certificate attached yet. Attach batch purity &amp; lab verification for transparent tracking.
                    </p>
                  )}
                </div>
              </div>

              {(isOld || isLow) && (
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-700">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isOld && isLow
                      ? 'Low supply & nearing 28-day reconstitution limit'
                      : isOld
                        ? 'Reconstituted >21 days ago'
                        : 'Low remaining volume (<30%)'}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Unopened Backup Vials */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900">Unopened Backup Stock</h3>
          </div>
          <span className="text-xs text-slate-400">Stored lyophilized (-20°C)</span>
        </div>

        {unopened.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">No unopened backup vials in stock.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {unopened.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {u.name} × {u.quantity}
                    </span>
                    <span className="text-[11px] font-mono-num px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                      {u.mgPerVial} mg
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-num text-slate-500 mt-0.5">
                    {u.lotNumber} · exp {u.expDate} {u.coaPurity ? `· ${u.coaPurity}` : ''}
                  </div>
                </div>
                <button
                  onClick={() => {
                    setMixWaterMl(2);
                    setMixingUnopened(u);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-teal-600 hover:text-teal-700 text-xs font-semibold text-slate-700 shrink-0 transition-colors cursor-pointer"
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  Mix vial
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Optional Kleros COA Escrow & Dispute Module */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gavel className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              Kleros COA Bond &amp; Dispute Layer (Optional Track Preview)
            </h3>
          </div>
          <span className="text-[10px] font-mono-num px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
            Interactive Contract Flow Preview · contracts/CoaBondEscrow.sol
          </span>
        </div>

        <p className="text-xs text-slate-600">
          Models <code className="font-mono-num bg-slate-100 px-1 rounded">CoaBondEscrow.sol</code> (ERC-792{' '}
          <code className="font-mono-num bg-slate-100 px-1 rounded">IArbitrable</code>): a COA verification agent stakes collateral behind a batch claim; if challenged with blind-test evidence, a Kleros ruling slashes the bond and updates on-chain agent reputation.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50 border border-slate-200/80 rounded-xl p-4 text-xs">
          <div>
            <div className="text-slate-400">Batch Lot #</div>
            <div className="font-mono-num font-semibold text-slate-900 mt-0.5">
              {vials[0]?.lotNumber || 'LOT-26A-119'}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Escrowed Agent Bond</div>
            <div className="font-mono-num font-bold text-slate-900 mt-0.5">
              ${bondUsdc} USDC ·{' '}
              <span
                className={
                  klerosStatus === 'slashed'
                    ? 'text-rose-600'
                    : klerosStatus === 'disputed'
                      ? 'text-amber-600'
                      : 'text-emerald-600'
                }
              >
                {klerosStatus.toUpperCase()}
              </span>
            </div>
          </div>
          <div>
            <div className="text-slate-400">Agent Reputation Score</div>
            <div className="font-mono-num font-bold text-slate-900 mt-0.5">
              {agentRep} pts
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <input
            type="text"
            value={challengeReason}
            onChange={(e) => setChallengeReason(e.target.value)}
            className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
            placeholder="Evidence summary..."
          />
          {klerosStatus === 'staked' && (
            <button
              onClick={() => setKlerosStatus('disputed')}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Challenge COA (Create Dispute)
            </button>
          )}
          {klerosStatus === 'disputed' && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setKlerosStatus('slashed');
                  setBondUsdc(0);
                  setAgentRep((r) => r - 5);
                }}
                className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                Simulate Ruling: Fraud (Slash Bond)
              </button>
              <button
                onClick={() => {
                  setKlerosStatus('valid');
                  setAgentRep((r) => r + 1);
                }}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                Ruling: Valid
              </button>
            </div>
          )}
          {(klerosStatus === 'slashed' || klerosStatus === 'valid') && (
            <button
              onClick={() => {
                setKlerosStatus('staked');
                setBondUsdc(500);
                setAgentRep(12);
              }}
              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Reset Escrow Preview
            </button>
          )}
        </div>
      </div>

      {/* Attach / Edit COA Modal */}
      {editingCoaVial && (
        <Modal
          onClose={() => setEditingCoaVial(null)}
          labelledBy="coa-modal-title"
          className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4"
        >
          <form onSubmit={handleSaveCoa} className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 id="coa-modal-title" className="text-base font-semibold text-slate-900">
                COA Record · {editingCoaVial.name} ({editingCoaVial.lotNumber})
              </h3>
              <button
                type="button"
                onClick={() => setEditingCoaVial(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Assay / Purity Result (e.g. 99.4% HPLC)
              </label>
              <input
                type="text"
                value={coaPurityInput}
                onChange={(e) => setCoaPurityInput(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Testing Laboratory
              </label>
              <input
                type="text"
                value={coaLabInput}
                onChange={(e) => setCoaLabInput(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Endotoxin</label>
                <select
                  value={coaEndotoxinInput}
                  onChange={(e) => setCoaEndotoxinInput(e.target.value as CoaResult)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="not-tested">Not tested</option>
                  <option value="pass">Pass</option>
                  <option value="fail">Fail</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Heavy metals</label>
                <select
                  value={coaHeavyMetalsInput}
                  onChange={(e) => setCoaHeavyMetalsInput(e.target.value as CoaResult)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="not-tested">Not tested</option>
                  <option value="pass">Pass</option>
                  <option value="fail">Fail</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={coaVerifiedInput}
                onChange={(e) => setCoaVerifiedInput(e.target.checked)}
                className="rounded accent-teal-600"
              />
              I have reviewed this certificate for the batch
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCoaVial(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
              >
                Save COA Record
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Add Active Vial Modal */}
      {showAddModal && (
        <Modal
          onClose={() => setShowAddModal(false)}
          labelledBy="add-vial-title"
          className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4"
        >
          <form onSubmit={handleCreateVial} className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 id="add-vial-title" className="text-base font-semibold text-slate-900">Add Reconstituted Vial</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Compound Name</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. GHK-Cu"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Vial Mass (mg)</label>
                <input
                  type="number"
                  step="0.5"
                  value={newMg}
                  onChange={(e) => setNewMg(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Water (mL)</label>
                <input
                  type="number"
                  step="0.5"
                  value={newWater}
                  onChange={(e) => setNewWater(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono-num"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lot Number</label>
                <input
                  type="text"
                  value={newLot}
                  onChange={(e) => setNewLot(e.target.value)}
                  placeholder="LOT-26X-101"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Expiration</label>
                <input
                  type="text"
                  value={newExp}
                  onChange={(e) => setNewExp(e.target.value)}
                  placeholder="2027-12"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono-num"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
              >
                Add to Stack
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Mix Unopened Vial Modal */}
      {mixingUnopened && (
        <Modal
          onClose={() => setMixingUnopened(null)}
          labelledBy="mix-vial-title"
          className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 id="mix-vial-title" className="text-base font-semibold text-slate-900">
              Reconstitute {mixingUnopened.name}
            </h3>
            <button
              type="button"
              onClick={() => setMixingUnopened(null)}
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <p className="text-xs text-slate-500">
            {mixingUnopened.mgPerVial} mg per vial. Enter the volume of diluent you are adding.
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Diluent water (mL)
            </label>
            <NumberInput
              value={mixWaterMl}
              min={0.1}
              step={0.5}
              onValueChange={setMixWaterMl}
              ariaLabel="Diluent water in mL"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono-num"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setMixingUnopened(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!Number.isFinite(mixWaterMl) || mixWaterMl <= 0}
              onClick={() => {
                onActivateUnopened(mixingUnopened.id, mixWaterMl);
                setMixingUnopened(null);
              }}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              Add to active vials
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};
