import React, { useRef, useState } from 'react';
import { BookOpen, FileSearch, Send, ShieldAlert, Sparkles, Upload } from 'lucide-react';
import { COMPOUND_REFERENCES } from '../data/constants';
import { AiConfig } from '../types';

interface ScienceScreenProps {
  aiConfig: AiConfig;
  onGoSettings: () => void;
}

const SAMPLE_COA_TEXT = `CERTIFICATE OF ANALYSIS — JANOSHIK ANALYTICAL
Sample: BPC-157 Lyophilized Powder
Batch / Lot: LOT-26A-119
Test Method: RP-HPLC / Mass Spectrometry
Measured Purity: 99.42%
Average Mass: 5.14 mg / vial
Endotoxins: < 0.05 EU/mg (PASS)
Heavy Metals (Pb, As, Hg, Cd): Within USP <232> limits (PASS)`;

function runOfflineCoaParser(text: string) {
  const purityMatch = text.match(/(\d{2}(?:\.\d{1,2})?)\s*%/);
  const lotMatch = text.match(/(?:Batch|Lot)[^:\n]*:\s*([A-Za-z0-9\-_]+)/i);
  const massMatch = text.match(/(\d+(?:\.\d+)?)\s*mg/i);
  const hasEndotoxinPass = /endotoxin.*pass|eu\/mg/i.test(text);
  const hasHeavyMetalPass = /heavy\s*metal.*pass|usp/i.test(text);

  return {
    purity: purityMatch ? `${purityMatch[1]}%` : 'Not detected',
    lot: lotMatch ? lotMatch[1] : 'Not detected',
    mass: massMatch ? `${massMatch[1]} mg` : 'Not detected',
    endotoxin: hasEndotoxinPass ? 'Pass indicator found' : 'Not specified',
    heavyMetals: hasHeavyMetalPass ? 'Pass indicator found' : 'Not specified',
  };
}

export const ScienceScreen: React.FC<ScienceScreenProps> = ({ aiConfig, onGoSettings }) => {
  const [coaInput, setCoaInput] = useState(SAMPLE_COA_TEXT);
  const [parsedResult, setParsedResult] = useState(() => runOfflineCoaParser(SAMPLE_COA_TEXT));
  const [coaParseMode, setCoaParseMode] = useState<'offline' | 'ai'>('offline');
  const [coaLoading, setCoaLoading] = useState(false);
  const coaFileRef = useRef<HTMLInputElement | null>(null);

  const [question, setQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState(false);

  const handleCoaFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setCoaInput(text);
      setParsedResult(runOfflineCoaParser(text));
      setCoaParseMode('offline');
    };
    reader.readAsText(file);
  };

  const handleParseCoa = async () => {
    const offline = runOfflineCoaParser(coaInput);
    setParsedResult(offline);
    setCoaParseMode('offline');

    if (!aiConfig.apiKey.trim()) return;
    setCoaLoading(true);
    try {
      const baseUrl =
        aiConfig.provider === 'openrouter'
          ? 'https://openrouter.ai/api/v1/chat/completions'
          : aiConfig.provider === 'deepseek'
            ? 'https://api.deepseek.com/v1/chat/completions'
            : 'https://api.openai.com/v1/chat/completions';

      const res = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${aiConfig.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: aiConfig.model || 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'Extract COA lab certificate fields as strict JSON with keys: purity, lot, mass, endotoxin, heavyMetals. Keep values concise.',
            },
            { role: 'user', content: coaInput },
          ],
        }),
      });
      const data = await res.json();
      const raw = data?.choices?.[0]?.message?.content || '';
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        setParsedResult({
          purity: parsed.purity || offline.purity,
          lot: parsed.lot || offline.lot,
          mass: parsed.mass || offline.mass,
          endotoxin: parsed.endotoxin || offline.endotoxin,
          heavyMetals: parsed.heavyMetals || offline.heavyMetals,
        });
        setCoaParseMode('ai');
      }
    } catch {
      // Keep offline parsed result on network error
    } finally {
      setCoaLoading(false);
    }
  };

  const handleAskScience = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;

    if (!aiConfig.apiKey.trim()) {
      setAiAnswer(
        'No API key configured. Add an OpenAI / OpenRouter / DeepSeek key in Settings to run live literature Q&A directly from your browser. Meanwhile, check the peer-reviewed reference cards on the left.'
      );
      return;
    }

    setLoadingAi(true);
    setAiAnswer('');
    try {
      const baseUrl =
        aiConfig.provider === 'openrouter'
          ? 'https://openrouter.ai/api/v1/chat/completions'
          : aiConfig.provider === 'deepseek'
            ? 'https://api.deepseek.com/v1/chat/completions'
            : 'https://api.openai.com/v1/chat/completions';

      const res = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${aiConfig.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: aiConfig.model || 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'You are an objective scientific literature assistant for PeptideLedger. Explain mechanisms, half-life, storage stability, and clinical vs preclinical evidence levels concisely. STRICT SAFETY RULE: Never recommend human dosages, never prescribe protocols, and never suggest vendors.',
            },
            { role: 'user', content: question },
          ],
        }),
      });
      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      setAiAnswer(content || JSON.stringify(data));
    } catch (err) {
      setAiAnswer(`Request error: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 bg-teal-50 border border-teal-200/70 px-2 py-0.5 rounded-full">
            Science Education &amp; Lab Verification
          </span>
          <h2 className="text-xl font-semibold text-slate-900 mt-1.5 tracking-tight">
            Evidence Library &amp; COA Lab Assistant
          </h2>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          <span>Educational &amp; QC parsing only · No dosing advice</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Evidence-Based Reference Cards */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <BookOpen className="w-4 h-4 text-teal-600" />
            <span>Peer-Reviewed &amp; Preclinical Reference Cards</span>
          </div>

          {COMPOUND_REFERENCES.map((c) => {
            const badgeStyle =
              c.evidenceLevel === 'Clinical / Approved'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : c.evidenceLevel === 'Early Human'
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200';

            return (
              <div
                key={c.id}
                className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{c.name}</h3>
                    <div className="text-xs text-slate-500">
                      {c.category} · t½ <span className="font-mono-num font-medium">{c.halfLifeLabel}</span>
                    </div>
                  </div>
                  <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${badgeStyle}`}>
                    {c.evidenceLevel}
                  </span>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">
                  <strong className="text-slate-900">Mechanism:</strong> {c.mechanism}
                </p>
                <p className="text-xs text-slate-700 leading-relaxed">
                  <strong className="text-slate-900">Storage &amp; Handling:</strong> {c.storage}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px] text-slate-500">
                  <span>{c.keyNotes}</span>
                  <span className="font-mono-num text-teal-700 font-medium">{c.referenceLabel}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: COA Parser + Optional Live AI Q&A */}
        <div className="lg:col-span-5 space-y-5">
          {/* Deterministic + AI COA Text Parser */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileSearch className="w-4 h-4 text-teal-600" />
                <h3 className="text-sm font-semibold text-slate-900">COA Certificate Parser</h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => coaFileRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 hover:bg-slate-50 text-[10px] font-semibold text-slate-600 cursor-pointer"
                >
                  <Upload className="w-3 h-3" />
                  Upload TXT
                </button>
                <input
                  ref={coaFileRef}
                  type="file"
                  accept=".txt,.csv,.log"
                  onChange={handleCoaFileUpload}
                  className="hidden"
                />
                <span className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                  {coaParseMode === 'ai' ? 'AI Extracted' : 'Offline Parser'}
                </span>
              </div>
            </div>

            <textarea
              rows={5}
              value={coaInput}
              onChange={(e) => setCoaInput(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs font-mono-num text-slate-800 focus:outline-none focus:bg-white focus:border-teal-500"
            />

            <button
              onClick={handleParseCoa}
              disabled={coaLoading}
              className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {coaLoading
                ? 'Extracting with AI...'
                : aiConfig.apiKey.trim()
                  ? 'Extract Quality Fields (Rule + AI)'
                  : 'Extract Quality Fields'}
            </button>

            <div className="grid grid-cols-2 gap-2 text-xs bg-emerald-50/60 border border-emerald-200/70 rounded-xl p-3">
              <div>
                <div className="text-[10px] text-slate-500">Purity</div>
                <div className="font-mono-num font-bold text-emerald-800">{parsedResult.purity}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Batch / Lot</div>
                <div className="font-mono-num font-bold text-slate-900">{parsedResult.lot}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Measured Mass</div>
                <div className="font-mono-num font-semibold text-slate-800">{parsedResult.mass}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Endotoxin / Metals</div>
                <div className="font-semibold text-emerald-700">{parsedResult.endotoxin}</div>
              </div>
            </div>
          </div>

          {/* Live AI Science Q&A (BYOK) */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-600" />
                <h3 className="text-sm font-semibold text-slate-900">AI Literature Q&amp;A (BYOK)</h3>
              </div>
              <button
                onClick={onGoSettings}
                className="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                {aiConfig.apiKey ? 'Key Configured' : 'Configure Key →'}
              </button>
            </div>

            <form onSubmit={handleAskScience} className="flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about half-life, stability, or study evidence..."
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:border-teal-500"
              />
              <button
                type="submit"
                disabled={loadingAi}
                className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {loadingAi ? '...' : 'Ask'}
              </button>
            </form>

            {aiAnswer && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                {aiAnswer}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
