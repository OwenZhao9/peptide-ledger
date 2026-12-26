import React, { useRef, useState } from 'react';
import { Download, KeyRound, Lock, RotateCcw, Trash2, Upload } from 'lucide-react';
import { AiConfig } from '../types';

interface SettingsScreenProps {
  aiConfig: AiConfig;
  onUpdateAiConfig: (next: AiConfig) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => boolean;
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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportJson(String(reader.result || ''));
      setStatusMsg(ok ? 'Backup imported successfully.' : 'Invalid JSON backup file.');
    };
    reader.readAsText(file);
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
              setStatusMsg('Sample demo data restored.');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Load Sample Demo Data
          </button>

          <button
            onClick={() => {
              onClearAll();
              setStatusMsg('All local data cleared.');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-semibold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All Data
          </button>
        </div>

        {statusMsg && (
          <div className="text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 rounded-lg px-3 py-2">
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
      </div>
    </div>
  );
};
