import { ArrowLeft } from 'lucide-react';
import { GeneralSettingsTab } from './GeneralSettingsTab';

type SettingsGeneralPageProps = {
  onBack: () => void;
};

/**
 * Central de preferências globais (fuso, formato de hora, tema, idioma).
 * Rota: /settings/general → PUT /api/settings/general
 */
export function SettingsGeneralPage({ onBack }: SettingsGeneralPageProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-[#F8FAFC] dark:bg-slate-950 animate-in fade-in duration-300 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
        <div className="max-w-[880px] mx-auto px-6 py-8 pb-40">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 text-sm font-bold mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </button>

        <header className="mb-10">
          <h1 className="text-2xl md:text-[28px] font-black text-slate-900 dark:text-white tracking-tight">
            Configurações Gerais
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-xl leading-relaxed">
            Gerencie o fuso horário, formato de data e aparência do sistema.
          </p>
        </header>

        <GeneralSettingsTab />
        </div>
      </div>
    </div>
  );
}
