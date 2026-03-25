import { Plus, ArrowRight, Users2, LayoutGrid } from 'lucide-react';
import { FUNNEL_BOARDS } from '../constants/panelFunnels';

type PanelsProps = {
  /** Abre a visualização Kanban do CRM (funil geral). */
  onOpenKanban?: (panelId?: string) => void;
};

export const Panels = ({ onOpenKanban }: PanelsProps) => {
  return (
    <div className="max-w-[1200px] mx-auto py-10 px-6 animate-in fade-in duration-500">
      <div className="text-center mb-12">
        <h1 className="text-2xl font-bold text-slate-800 mb-2">Painéis</h1>
        <p className="text-sm text-slate-500 font-medium">
          Controle suas vendas, crie funis, tarefas e atividades utilizando os novos painéis
        </p>
      </div>

      <div className="max-w-5xl mx-auto space-y-12">
        <button
          type="button"
          className="w-full max-w-sm h-40 border-2 border-dashed border-slate-300 rounded-xl flex flex-col items-center justify-center text-slate-400 hover:text-indigo-600 hover:border-indigo-300 hover:bg-indigo-50/50 transition-all group mx-auto"
        >
          <Plus className="w-8 h-8 mb-2 group-hover:scale-110 transition-transform" />
          <span className="font-medium">Novo painel</span>
        </button>

        <div className="h-px bg-slate-200 w-full" />

        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {FUNNEL_BOARDS.map((board) => (
            <div
              key={board.id}
              className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col min-h-[200px]"
            >
              <div className={`p-6 border-b flex-1 ${board.id === 'Minhas Tarefas' ? 'border-orange-400/30' : 'border-slate-100'}`}>
                <div className="flex items-start gap-3">
                  <span className={`w-10 h-10 rounded-lg ${board.bg} ${board.color} flex items-center justify-center shrink-0`}>
                    <LayoutGrid className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm mb-1">{board.name}</h3>
                    <p className="text-xs text-slate-500 leading-relaxed">{board.description}</p>
                  </div>
                </div>
              </div>
              <div
                className={`p-4 flex items-center justify-between border-t ${
                  board.id === 'Minhas Tarefas' ? 'border-orange-500 bg-orange-50/30' : 'border-slate-100 bg-slate-50/50'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Users2 className="w-4 h-4 text-slate-500 shrink-0" />
                  <span className="text-sm font-semibold text-slate-600 truncate">Equipe</span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenKanban?.(board.id)}
                  className="flex items-center gap-1.5 px-4 py-1.5 bg-white border border-slate-200 rounded-full text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors shadow-sm shrink-0"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  Abrir
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
