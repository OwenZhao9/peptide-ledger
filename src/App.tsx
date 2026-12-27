import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Calculator,
  CalendarCheck,
  Database,
  Download,
  Layers,
  Lock,
  Settings,
} from 'lucide-react';
import { AnalyticsScreen } from './components/AnalyticsScreen';
import { BodyMapModal } from './components/BodyMapModal';
import { CalculatorScreen } from './components/CalculatorScreen';
import { IosInstallModal } from './components/IosInstallModal';
import { ScienceScreen } from './components/ScienceScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { StackScreen } from './components/StackScreen';
import { TodayScreen } from './components/TodayScreen';
import { useLedger } from './lib/useLedger';
import { NavTab } from './types';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'today', label: 'Today', icon: CalendarCheck },
  { id: 'calculator', label: 'Calculator', icon: Calculator },
  { id: 'stack', label: 'Stack & COA', icon: Layers },
  { id: 'analytics', label: 'Analytics', icon: Activity },
  { id: 'science', label: 'Science & AI', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [showIosInstall, setShowIosInstall] = useState(false);
  const ledger = useLedger();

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

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowIosInstall(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Get iOS App</span>
              <span className="sm:hidden">iOS</span>
            </button>
            <button
              onClick={ledger.resetDemo}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-medium text-slate-600 whitespace-nowrap transition-colors cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>
          </div>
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
            vials={ledger.vials}
            schedule={ledger.schedule}
            logs={ledger.logs}
            wellness={ledger.wellness}
            onOpenLogModal={(dose) => ledger.setLoggingDose(dose)}
            onSnoozeDose={ledger.snoozeDose}
            onSkipDose={ledger.skipDose}
            onAddSchedule={ledger.addSchedule}
            onUpdateWellness={ledger.setWellness}
          />
        )}

        {activeTab === 'calculator' && <CalculatorScreen onSaveAsVial={ledger.saveAsVial} />}

        {activeTab === 'stack' && (
          <StackScreen
            vials={ledger.vials}
            unopened={ledger.unopened}
            onAddVial={ledger.saveAsVial}
            onDeleteVial={ledger.deleteVial}
            onUpdateVialCoa={ledger.updateVialCoa}
            onActivateUnopened={ledger.activateUnopened}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsScreen
            logs={ledger.logs}
            vials={ledger.vials}
            wellness={ledger.wellness}
            onAddPastDose={ledger.addPastDose}
          />
        )}

        {activeTab === 'science' && (
          <ScienceScreen aiConfig={ledger.aiConfig} onGoSettings={() => setActiveTab('settings')} />
        )}

        {activeTab === 'settings' && (
          <SettingsScreen
            aiConfig={ledger.aiConfig}
            onUpdateAiConfig={ledger.setAiConfig}
            onExportJson={ledger.exportJson}
            onImportJson={ledger.importJson}
            onResetDemo={ledger.resetDemo}
            onClearAll={ledger.clearAll}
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
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-lg text-[10px] font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                active ? 'text-teal-700 font-semibold' : 'text-slate-500'
              }`}
            >
              <span
                aria-hidden="true"
                className={`absolute -top-1.5 left-1/2 -translate-x-1/2 h-0.5 w-6 rounded-full bg-teal-600 transition-opacity ${
                  active ? 'opacity-100' : 'opacity-0'
                }`}
              />
              <Icon className="w-4 h-4" />
              <span>{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      {showIosInstall && <IosInstallModal onClose={() => setShowIosInstall(false)} />}

      {/* Injection Site Rotation Modal */}
      {ledger.loggingDose && (
        <BodyMapModal
          dose={ledger.loggingDose}
          vial={ledger.vials.find((v) => v.id === ledger.loggingDose?.vialId)}
          suggestedSite={ledger.suggested}
          recentSites={ledger.recentIds}
          onConfirm={ledger.confirmDose}
          onSkip={ledger.skipDose}
          onClose={() => ledger.setLoggingDose(null)}
        />
      )}
    </div>
  );
}

export default App;
