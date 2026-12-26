import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Gavel, RefreshCw, ShieldAlert, Wallet } from 'lucide-react';
import {
  BATCH_STATUS_LABEL,
  KLEROS_ARBITRATOR,
  KLEROS_CHAIN,
  KLEROS_ESCROW,
  OnChainBatch,
  hasEscrowDeployment,
} from '../data/kleros';
import {
  challengeBatch,
  connectWallet,
  fetchArbitrationFee,
  fetchBatches,
  hashCoaText,
  stakeBatch,
  switchToKlerosChain,
} from '../lib/kleros';
import { Vial } from '../types';

interface KlerosBondPanelProps {
  vials: Vial[];
}

type Notice = { tone: 'ok' | 'error' | 'info'; text: string; txHash?: string } | null;

const shortAddr = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-4)}`;
const eth = (wei: bigint) => (Number(wei) / 1e18).toFixed(6);

export const KlerosBondPanel: React.FC<KlerosBondPanelProps> = ({ vials }) => {
  const [batches, setBatches] = useState<OnChainBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [readError, setReadError] = useState('');
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [feeWei, setFeeWei] = useState<string | null>(null);

  const defaultLot = useMemo(() => vials.find((v) => v.lotNumber)?.lotNumber ?? '', [vials]);
  const [lotNumber, setLotNumber] = useState(defaultLot);
  const [bondEth, setBondEth] = useState('0.0005');
  const [evidence, setEvidence] = useState('');

  const deployed = hasEscrowDeployment();

  const refresh = useCallback(async () => {
    setLoading(true);
    setReadError('');
    try {
      const rows = await fetchBatches();
      setBatches(rows);
    } catch (err) {
      setReadError(err instanceof Error ? err.message : 'Failed to read from Arbitrum Sepolia RPC.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    fetchArbitrationFee()
      .then(setFeeWei)
      .catch(() => setFeeWei(null));
  }, [refresh]);

  const handleConnect = async () => {
    setNotice(null);
    try {
      const res = await connectWallet();
      setAccount(res.address);
      setChainId(res.chainId);
      if (res.chainId !== KLEROS_CHAIN.id) {
        setNotice({ tone: 'info', text: 'Wallet connected on chain ' + res.chainId + '. Switch to ' + KLEROS_CHAIN.name + ' to transact.' });
      }
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Wallet connection failed.' });
    }
  };

  const handleSwitch = async () => {
    setNotice(null);
    try {
      await switchToKlerosChain();
      const eth = window.ethereum;
      const chainHex = String(await eth?.request({ method: 'eth_chainId' }));
      setChainId(parseInt(chainHex, 16));
      setNotice({ tone: 'ok', text: 'Switched to ' + KLEROS_CHAIN.name + '.' });
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Could not switch network.' });
    }
  };

  const handleStake = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) {
      setNotice({ tone: 'error', text: 'Connect a wallet first.' });
      return;
    }
    if (chainId !== KLEROS_CHAIN.id) {
      setNotice({ tone: 'error', text: 'Switch your wallet to ' + KLEROS_CHAIN.name + ' first.' });
      return;
    }
    const lot = lotNumber.trim();
    const bond = Number(bondEth);
    if (!lot) {
      setNotice({ tone: 'error', text: 'Enter the batch lot number.' });
      return;
    }
    if (!Number.isFinite(bond) || bond <= 0) {
      setNotice({ tone: 'error', text: 'Enter a bond greater than zero.' });
      return;
    }
    setBusy(true);
    setNotice({ tone: 'info', text: 'Confirm the stake transaction in your wallet...' });
    try {
      const vial = vials.find((v) => v.lotNumber === lot);
      const hash = await hashCoaText(lot + '|' + (vial?.coaPurity ?? ''));
      const txHash = await stakeBatch(lot, hash, bondEth);
      setNotice({ tone: 'ok', text: 'COA bond staked on-chain.', txHash });
      await refresh();
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Stake transaction failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleChallenge = async (batchId: number) => {
    if (!account || chainId !== KLEROS_CHAIN.id) {
      setNotice({ tone: 'error', text: 'Connect a wallet on ' + KLEROS_CHAIN.name + ' to raise a dispute.' });
      return;
    }
    if (!evidence.trim()) {
      setNotice({ tone: 'error', text: 'Add evidence first (a link or short description of the blind test).' });
      return;
    }
    setBusy(true);
    setNotice({ tone: 'info', text: 'Confirm the dispute transaction in your wallet. It pays the live Kleros arbitration fee.' });
    try {
      const res = await challengeBatch(batchId, evidence.trim());
      const idText = res.disputeId === null ? '' : ' Kleros dispute #' + res.disputeId + '.';
      setNotice({ tone: 'ok', text: 'Dispute created on Kleros.' + idText + ' A Kleros jury ruling will settle the bond automatically.', txHash: res.hash });
      await refresh();
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Challenge transaction failed.' });
    } finally {
      setBusy(false);
    }
  };

  const statusStyle = (status: number) => {
    if (status === 3) return 'bg-rose-50 text-rose-700 border-rose-200';
    if (status === 2) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 1) return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  };

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Gavel className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            Kleros COA Bond &amp; Dispute Layer
          </h3>
        </div>
        <span className="text-[10px] font-mono-num px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
          Live on Arbitrum Sepolia · Kleros V2 testnet
        </span>
      </div>

      <p className="text-xs text-slate-600">
        A verification agent stakes an ETH bond behind a COA claim. A challenger pays the live Kleros
        arbitration fee to open a real dispute; the Kleros jury ruling calls back{' '}
        <code className="font-mono-num bg-slate-100 px-1 rounded">rule()</code> and settles the bond
        plus the agent&apos;s on-chain reputation.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
        <a
          href={KLEROS_CHAIN.explorer + '/address/' + KLEROS_ESCROW}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono-num text-slate-700 hover:border-indigo-300"
        >
          Escrow {deployed ? shortAddr(KLEROS_ESCROW) : 'not configured'}
          <ExternalLink className="w-3 h-3 shrink-0" />
        </a>
        <a
          href={KLEROS_CHAIN.explorer + '/address/' + KLEROS_ARBITRATOR}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono-num text-slate-700 hover:border-indigo-300"
        >
          KlerosCore {shortAddr(KLEROS_ARBITRATOR)}
          <ExternalLink className="w-3 h-3 shrink-0" />
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {account ? (
          <>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 border border-slate-200 px-2.5 py-1.5 font-mono-num text-slate-800">
              {shortAddr(account)} · chain {chainId ?? '?'}
            </span>
            {chainId !== KLEROS_CHAIN.id && (
              <button
                type="button"
                onClick={() => void handleSwitch()}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
              >
                Switch to {KLEROS_CHAIN.name}
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={() => void handleConnect()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
          >
            <Wallet className="w-3.5 h-3.5" />
            Connect Wallet
          </button>
        )}
        <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono-num text-slate-600">
          Kleros fee: {feeWei ? eth(BigInt(feeWei)) + ' ETH' : '...'}
        </span>
        <button
          type="button"
          onClick={() => void refresh()}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer"
        >
          <RefreshCw className={'w-3 h-3 ' + (loading ? 'animate-spin' : '')} />
          Refresh
        </button>
      </div>

      {notice && (
        <div
          className={
            'rounded-lg border px-3 py-2 text-xs flex flex-wrap items-center gap-2 ' +
            (notice.tone === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : notice.tone === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-slate-50 border-slate-200 text-slate-700')
          }
        >
          <span className="break-all">{notice.text}</span>
          {notice.txHash && (
            <a
              href={KLEROS_CHAIN.explorer + '/tx/' + notice.txHash}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold underline"
            >
              {shortAddr(notice.txHash)} <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {readError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          On-chain read failed: {readError}
        </div>
      )}

      {deployed ? (
        <form
          onSubmit={(e) => void handleStake(e)}
          className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-slate-50 border border-slate-200/80 rounded-xl p-3"
        >
          <input
            value={lotNumber}
            onChange={(e) => setLotNumber(e.target.value)}
            placeholder="Batch lot number"
            aria-label="Batch lot number"
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono-num"
          />
          <input
            value={bondEth}
            onChange={(e) => setBondEth(e.target.value)}
            placeholder="Bond in ETH"
            aria-label="Bond amount in ETH"
            inputMode="decimal"
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono-num"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            {busy ? 'Waiting for wallet...' : 'Stake COA bond on-chain'}
          </button>
          <p className="sm:col-span-1 text-[11px] text-slate-500 leading-snug">
            Sends a real transaction on {KLEROS_CHAIN.name}. The bond is held by the escrow contract.
          </p>
        </form>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
          The escrow contract address is not configured in this build yet.
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Challenge evidence (used by the dispute buttons below)
        </label>
        <textarea
          rows={2}
          value={evidence}
          onChange={(e) => setEvidence(e.target.value)}
          placeholder="e.g. Blind HPLC retest measured 81.4% vs 99.4% claimed - report link"
          className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:bg-white focus:border-indigo-500"
        />
      </div>

      <div className="space-y-2">
        {loading && batches.length === 0 ? (
          <p className="text-xs text-slate-500">Reading escrow state from {KLEROS_CHAIN.name}...</p>
        ) : batches.length === 0 ? (
          <p className="text-xs text-slate-500">
            No on-chain batches yet. Stake the first COA bond above to open the ledger.
          </p>
        ) : (
          batches.map((b) => (
            <div
              key={b.id}
              className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono-num font-bold text-slate-900">#{b.id}</span>
                  <span className="font-semibold text-slate-900">{b.lotNumber}</span>
                  <span
                    className={
                      'px-2 py-0.5 rounded-full border text-[10px] font-semibold ' +
                      statusStyle(b.status)
                    }
                  >
                    {BATCH_STATUS_LABEL[b.status] ?? 'Unknown'}
                  </span>
                </div>
                <div className="text-[11px] font-mono-num text-slate-600">
                  Bond {eth(b.bondAmount)} ETH
                  {b.disputeId > 0 ? ' · dispute #' + b.disputeId : ''}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span className="font-mono-num break-all">
                  agent {shortAddr(b.supplierAgent)}
                  {b.challenger !== '0x0000000000000000000000000000000000000000'
                    ? ' · challenger ' + shortAddr(b.challenger)
                    : ''}
                </span>
                {b.status === 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleChallenge(b.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Challenge on Kleros
                  </button>
                )}
                {b.status === 1 && (
                  <span className="text-amber-700 font-medium">Awaiting Kleros jury ruling</span>
                )}
                {b.status === 2 && (
                  <span className="text-emerald-700 font-medium">Ruled valid: bond returned to agent</span>
                )}
                {b.status === 3 && (
                  <span className="text-rose-700 font-medium">Ruled fraud: bond paid to challenger</span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
