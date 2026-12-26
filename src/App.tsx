import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Calculator,
  CalendarCheck,
  Database,
  Layers,
  Lock,
  Settings,
} from 'lucide-react';
import { AnalyticsScreen } from './components/AnalyticsScreen';
import { BodyMapModal } from './components/BodyMapModal';
import { CalculatorScreen } from './components/CalculatorScreen';
import { ScienceScreen } from './components/ScienceScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { StackScreen } from './components/StackScreen';
import { TodayScreen } from './components/TodayScreen';
import {
  DEFAULT_AI_CONFIG,
  getSuggestedSite,
  INITIAL_LOGS,
  INITIAL_SCHEDULE,
  INITIAL_UNOPENED,
  INITIAL_VIALS,
  INITIAL_WELLNESS,
} from './data/constants';
import {
  AiConfig,
  DoseLogEntry,
  InjectionSiteId,
  NavTab,
  ScheduledDose,
  UnopenedVial,
  Vial,
  WellnessCheckIn,
} from './types';

const STORAGE_KEY = 'peptide_ledger_v1';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'today', label: 'Today', icon: CalendarCheck },
  { id: 'calculator', label: 'Calculator', icon: Calculator },
  { id: 'stack', label: 'Stack & COA', icon: Layers },
  { id: 'analytics', label: 'Analytics', icon: Activity },
  { id: 'science', label: 'Science & AI', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

export function App() {
  const saved = loadSavedState();

  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [vials, setVials] = useState<Vial[]>(() => saved?.vials ?? INITIAL_VIALS);
  const [unopened, setUnopened] = useState<UnopenedVial[]>(
    () => saved?.unopened ?? INITIAL_UNOPENED
  );
  const [schedule, setSchedule] = useState<ScheduledDose[]>(
    () => saved?.schedule ?? INITIAL_SCHEDULE
  );
  const [logs, setLogs] = useState<DoseLogEntry[]>(() => saved?.logs ?? INITIAL_LOGS);
  const [wellness, setWellness] = useState<WellnessCheckIn>(
    () => saved?.wellness ?? INITIAL_WELLNESS
  );
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => saved?.aiConfig ?? DEFAULT_AI_CONFIG);

  const [loggingDose, setLoggingDose] = useState<ScheduledDose | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ vials, unopened, schedule, logs, wellness, aiConfig })
      );
    } catch {}
  }, [vials, unopened, schedule, logs, wellness, aiConfig]);

  const { suggested, recentIds } = getSuggestedSite(logs);

  const handleConfirmDose = (doseId: string, siteId: InjectionSiteId, actualAmount: number) => {
    const target = schedule.find((s) => s.id === doseId);
    if (!target) return;

    const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    setSchedule((prev) =>
      prev.map((s) =>
        s.id === doseId
          ? { ...s, status: 'logged', loggedAt: nowStr, siteId, doseAmount: actualAmount }
          : s
      )
    );

    const amountMg = target.doseUnit === 'mcg' ? actualAmount / 1000 : actualAmount;
    setVials((prev) =>
      prev.map((v) =>
        v.id === target.vialId
          ? { ...v, remainingMg: Math.max(0, Number((v.remainingMg - amountMg).toFixed(3))) }
          : v
      )
    );

    setLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        vialId: target.vialId,
        peptideName: target.peptideName,
        doseAmount: actualAmount,
        doseUnit: target.doseUnit,
        drawUnits: target.drawUnits,
        drawMl: target.drawMl,
        siteId,
        timestamp: new Date().toISOString(),
        status: 'logged',
      },
      ...prev,
    ]);
    setLoggingDose(null);
  };

  const handleSkipDose = (doseId: string) => {
    setSchedule((prev) => prev.map((s) => (s.id === doseId ? { ...s, status: 'skipped' } : s)));
    setLoggingDose(null);
  };

  const handleSnoozeDose = (doseId: string) => {
    setSchedule((prev) => prev.map((s) => (s.id === doseId ? { ...s, status: 'snoozed' } : s)));
  };

  const handleAddSchedule = (item: ScheduledDose) => {
    setSchedule((prev) => [...prev, item]);
  };

  const handleSaveAsVial = (vial: Vial) => {
    setVials((prev) => [vial, ...prev]);
  };

  const handleDeleteVial = (id: string) => {
    setVials((prev) => prev.filter((v) => v.id !== id));
  };

  const handleUpdateVialCoa = (
    id: string,
    coaPurity: string,
    coaLab: string,
    coaVerified: boolean
  ) => {
    setVials((prev) =>
      prev.map((v) => (v.id === id ? { ...v, coaPurity, coaLab, coaVerified } : v))
    );
  };

  const handleActivateUnopened = (unopenedId: string, waterMl: number) => {
    const target = unopened.find((u) => u.id === unopenedId);
    if (!target) return;

    const newVial: Vial = {
      id: `vial-${Date.now()}`,
      name: target.name,
      shortCode: target.shortCode,
      color: target.color,
      totalMg: target.mgPerVial,
      waterMl,
      remainingMg: target.mgPerVial,
      reconstitutedDate: new Date().toISOString().slice(0, 10),
      lotNumber: target.lotNumber,
      expDate: target.expDate,
      coaPurity: target.coaPurity,
      coaLab: target.coaLab,
      coaVerified: Boolean(target.coaPurity),
      defaultDoseAmount: 250,
      defaultDoseUnit: 'mcg',
      syringeId: 'u100_1ml',
    };
    setVials((prev) => [newVial, ...prev]);
    setUnopened((prev) =>
      prev
        .map((u) => (u.id === unopenedId ? { ...u, quantity: u.quantity - 1 } : u))
        .filter((u) => u.quantity > 0)
    );
  };

  const handleAddPastDose = (entry: DoseLogEntry) => {
    setLogs((prev) => [entry, ...prev]);
  };

  const handleExportJson = () => {
    const blob = new Blob(
      [JSON.stringify({ vials, unopened, schedule, logs, wellness }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `peptide-ledger-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (raw: string): boolean => {
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.vials)) return false;
      setVials(parsed.vials);
      if (Array.isArray(parsed.unopened)) setUnopened(parsed.unopened);
      if (Array.isArray(parsed.schedule)) setSchedule(parsed.schedule);
      if (Array.isArray(parsed.logs)) setLogs(parsed.logs);
      if (parsed.wellness) setWellness(parsed.wellness);
      return true;
    } catch {
      return false;
    }
  };

  const handleResetDemo = () => {
    setVials(INITIAL_VIALS);
    setUnopened(INITIAL_UNOPENED);
    setSchedule(INITIAL_SCHEDULE);
    setLogs(INITIAL_LOGS);
    setWellness(INITIAL_WELLNESS);
  };

  const handleClearAll = () => {
    setVials([]);
    setUnopened([]);
    setSchedule([]);
    setLogs([]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7F9] text-slate-900">
      {/* Top Clinical Utility Bar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center font-mono-num font-bold text-xs tracking-tighter">
              PL
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm sm:text-base tracking-tight text-slate-900">
                  PeptideLedger
                </span>
                <span className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[10px] font-semibold text-emerald-700 whitespace-nowrap">
                  <Lock className="w-2.5 h-2.5 shrink-0" />
                  Local-Only
                </span>
              </div>
            </div>
          </div>

          {/* Desktop Navigation Pills */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/70">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-medium text-slate-600 whitespace-nowrap transition-colors cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="hidden sm:inline">Reset Demo</span>
          </button>
        </div>

        {/* Non-Medical Compliance Strip */}
        <div className="bg-slate-900 text-slate-300 text-[11px] px-4 py-1.5">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 truncate">
              <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
              <span>
                Calculation, inventory &amp; educational reference utility only. Not medical advice. Sample demo data loaded.
              </span>
            </span>
            <span className="hidden sm:inline font-mono-num text-emerald-400 shrink-0">
              All 6 Modules Live
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-10">
        {activeTab === 'today' && (
          <TodayScreen
            vials={vials}
            schedule={schedule}
            wellness={wellness}
            onOpenLogModal={(dose) => setLoggingDose(dose)}
            onSnoozeDose={handleSnoozeDose}
            onSkipDose={handleSkipDose}
            onAddSchedule={handleAddSchedule}
            onUpdateWellness={setWellness}
          />
        )}

        {activeTab === 'calculator' && <CalculatorScreen onSaveAsVial={handleSaveAsVial} />}

        {activeTab === 'stack' && (
          <StackScreen
            vials={vials}
            unopened={unopened}
            onAddVial={handleSaveAsVial}
            onDeleteVial={handleDeleteVial}
            onUpdateVialCoa={handleUpdateVialCoa}
            onActivateUnopened={handleActivateUnopened}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsScreen
            logs={logs}
            wellness={wellness}
            onAddPastDose={handleAddPastDose}
          />
        )}

        {activeTab === 'science' && (
          <ScienceScreen
            aiConfig={aiConfig}
            onGoSettings={() => setActiveTab('settings')}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsScreen
            aiConfig={aiConfig}
            onUpdateAiConfig={setAiConfig}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onResetDemo={handleResetDemo}
            onClearAll={handleClearAll}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-1 py-1.5 flex items-center justify-around">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-medium ${
                active ? 'text-teal-700 font-semibold' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* Injection Site Rotation Modal */}
      {loggingDose && (
        <BodyMapModal
          dose={loggingDose}
          suggestedSite={suggested}
          recentSites={recentIds}
          onConfirm={handleConfirmDose}
          onSkip={handleSkipDose}
          onClose={() => setLoggingDose(null)}
        />
      )}
    </div>
  );
}

export default App;
