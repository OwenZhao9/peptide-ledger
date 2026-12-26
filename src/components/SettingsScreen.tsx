import React, { useRef, useState } from 'react';
import { Download, KeyRound, Lock, RotateCcw, Trash2, Upload } from 'lucide-react';
import type { ImportResult } from '../lib/useLedger';
import { AiConfig } from '../types';

interface SettingsScreenProps {
  aiConfig: AiConfig;
  onUpdateAiConfig: (next: AiConfig) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => ImportResult;
  onResetDemo: () => void;
  onClearAll: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  aiConfig,
  onUpdateAiConfig,
  onExportJson,
  onImportJson,
  onResetDemo,
  onClearAll,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [statusTone, setStatusTone] = useState<'ok' | 'error'>('ok');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = onImportJson(String(reader.result || ''));
      if (result.ok) {
        setStatusTone('ok');
        setStatusMsg('Backup imported successfully.');
      } else {
        setStatusTone('error');
        setStatusMsg(`Import failed: ${result.error || 'invalid backup file'}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Privacy Architecture */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-3">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-emerald-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Local-First Data Sovereignty
          </h2>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          PeptideLedger stores all vials, reconstitution math, injection site history, COA records, and optional API keys strictly in your browser&apos;s{' '}
          <code className="font-mono-num bg-slate-100 px-1.5 py-0.5 rounded">localStorage</code>. There is no backend server, no account tracking, and no third-party telemetry.
        </p>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            onClick={onExportJson}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON Backup
          </button>

          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import JSON Backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            onClick={() => {
              onResetDemo();
              setStatusTone('ok');
              setStatusMsg('Sample demo data restored. API key kept.');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Load Sample Demo Data
          </button>

          <button
            onClick={() => {
              const confirmed = window.confirm(
                'Clear all local data, including the saved AI API key? This cannot be undone.'
              );
              if (!confirmed) return;
              onClearAll();
              setStatusTone('ok');
              setStatusMsg('All local data and API key cleared.');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-semibold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All Data
          </button>
        </div>

        <p className="text-[11px] text-slate-500">
          JSON backups include vials, unopened stock, scheduled doses, dose logs and wellness check-ins. API keys are never exported.
        </p>

        {statusMsg && (
          <div
            className={`text-xs font-medium rounded-lg px-3 py-2 border ${
              statusTone === 'ok'
                ? 'text-teal-700 bg-teal-50 border-teal-200'
                : 'text-rose-700 bg-rose-50 border-rose-200'
            }`}
          >
            {statusMsg}
          </div>
        )}
      </div>

      {/* Optional AI BYOK */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-teal-600" />
          <h3 className="text-base font-semibold text-slate-900">
            AI Assistant Configuration (Optional BYOK)
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Provider</label>
            <select
              value={aiConfig.provider}
              onChange={(e) =>
                onUpdateAiConfig({
                  ...aiConfig,
                  provider: e.target.value as AiConfig['provider'],
                })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
            >
              <option value="openai">OpenAI</option>
              <option value="openrouter">OpenRouter</option>
              <option value="deepseek">DeepSeek</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Model</label>
            <input
              type="text"
              value={aiConfig.model}
              onChange={(e) => onUpdateAiConfig({ ...aiConfig, model: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono-num"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            API Key (saved locally in browser only)
          </label>
          <input
            type="password"
            value={aiConfig.apiKey}
            onChange={(e) => onUpdateAiConfig({ ...aiConfig, apiKey: e.target.value })}
            placeholder="sk-..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono-num"
          />
        </div>

        <p className="text-[11px] text-slate-500 leading-relaxed">
          On the hosted site the assistant works without a key through a rate-limited server-side
          proxy: only the certificate text or question you submit is sent to the model. Adding your
          own key skips the proxy and calls your provider directly from this browser. Your ledger
          data is never sent either way.
        </p>
      </div>
    </div>
  );
};
