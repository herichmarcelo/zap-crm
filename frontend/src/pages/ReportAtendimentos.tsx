import { Download, RefreshCw, CheckCircle, ChevronDown, MessageCircle } from 'lucide-react';

export const ReportAtendimentos = () => {
  return (
    <div className="flex flex-col h-full bg-[#f8fafc] animate-in fade-in duration-500">
      
      {/* Top Banner */}
      <div className="h-14 bg-white px-8 flex items-center border-b border-slate-200 shrink-0">
        <h1 className="text-xl font-bold text-slate-800">Relatório de atendimentos</h1>
      </div>

      <div className="flex-1 overflow-auto p-8 max-w-[1600px] mx-auto w-full">
        
        {/* Header Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
           <div>
              <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Relatório de atendimentos</h2>
              <p className="text-[13px] font-medium text-slate-500 mt-0.5">1 atendimento encontrado</p>
           </div>
           <div className="flex items-center gap-3">
              <button className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-full text-[13px] font-bold text-slate-600 hover:bg-slate-50 transition-colors">
                <CheckCircle className="w-4 h-4" />
                Concluir atendimentos
              </button>
              <button className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-full text-[13px] font-bold text-slate-600 hover:bg-slate-50 transition-colors">
                <Download className="w-4 h-4" />
                Exportar
              </button>
              <button className="flex items-center justify-center w-9 h-9 border border-slate-200 rounded-full text-slate-600 hover:bg-slate-50 transition-colors">
                 <RefreshCw className="w-4 h-4" />
              </button>
           </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 mb-6">
           <div className="relative">
              <input 
                type="text" 
                placeholder="Filtrar..." 
                className="h-10 pl-4 pr-10 w-64 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder:text-slate-400"
              />
           </div>
           <button className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-[13px] font-bold text-slate-600 hover:bg-slate-50 transition-colors">
              Mais filtros <ChevronDown className="w-4 h-4 ml-1" />
           </button>
        </div>

        {/* Data Table */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col">
           <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                 <thead>
                    <tr className="bg-slate-50/50 border-b border-slate-100">
                       <th className="px-6 py-4 text-[12px] font-semibold text-slate-500">Protocolo</th>
                       <th className="px-6 py-4 text-[12px] font-semibold text-slate-500">Contato</th>
                       <th className="px-6 py-4 text-[12px] font-semibold text-slate-500">Usuário/Equipe</th>
                       <th className="px-6 py-4 text-[12px] font-semibold text-slate-500">Origem</th>
                       <th className="px-6 py-4 text-[12px] font-semibold text-slate-500">Início/Conclusão</th>
                       <th className="px-6 py-4 text-[12px] font-semibold text-slate-500">Tempo de inatividade</th>
                       <th className="px-6 py-4 text-[12px] font-semibold text-slate-500">Tempo atendimento</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-100">
                    
                    {/* Row 1 */}
                    <tr className="hover:bg-slate-50/50 transition-colors group">
                       <td className="px-6 py-4 align-top">
                          <div className="flex flex-col items-start gap-1">
                             <span className="text-[13px] font-medium text-slate-800">42026031700001</span>
                             <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-[10px] font-bold rounded-md">Em andamento</span>
                          </div>
                       </td>
                       <td className="px-6 py-4 align-top">
                          <div className="flex flex-col">
                             <span className="text-[13px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer">Herich Marcelo</span>
                             <span className="text-[12px] text-slate-500">(65) 98820-6525</span>
                          </div>
                       </td>
                       <td className="px-6 py-4 align-top">
                          <div className="flex flex-col">
                             <span className="text-[13px] font-medium text-slate-800">Herich Marcelo</span>
                             <span className="text-[12px] text-slate-500">Geral</span>
                          </div>
                       </td>
                       <td className="px-6 py-4 align-top">
                          <div className="flex items-center gap-1.5">
                             <div className="w-4 h-4 bg-green-500 rounded-sm flex items-center justify-center">
                               <MessageCircle className="w-2.5 h-2.5 text-white" />
                             </div>
                             <span className="text-[13px] font-medium text-slate-600">(31) 97240-8841</span>
                          </div>
                       </td>
                       <td className="px-6 py-4 align-top">
                          <div className="flex flex-col gap-0.5">
                             <span className="text-[11px] font-bold text-slate-500 uppercase tracking-tight">INÍCIO: <span className="text-slate-700">17/03 18:06</span></span>
                             <span className="text-[11px] font-bold text-slate-500 uppercase tracking-tight">CONCLUSÃO: <span className="text-slate-700">-</span></span>
                          </div>
                       </td>
                       <td className="px-6 py-4 align-top">
                          <span className="text-[12px] font-bold text-slate-500 uppercase">HÁ 7 HORAS</span>
                       </td>
                       <td className="px-6 py-4 align-top">
                          <div className="flex flex-col gap-0.5">
                             <span className="text-[11px] font-bold text-slate-500 uppercase tracking-tight">PRIMEIRA RESPOSTA: <span className="text-slate-700">-</span></span>
                             <span className="text-[11px] font-bold text-slate-500 uppercase tracking-tight">TEMPO TOTAL: <span className="text-slate-700">-</span></span>
                          </div>
                       </td>
                    </tr>

                 </tbody>
              </table>
           </div>

           {/* Pagination Footer */}
           <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-center gap-4 bg-white mt-auto">
              <span className="text-[13px] font-medium text-slate-500">1-1 de 1</span>
              <div className="flex items-center gap-1">
                 <button className="p-1 hover:bg-slate-100 rounded text-slate-400 transition-colors cursor-not-allowed opacity-50">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
                 </button>
                 <button className="p-1 hover:bg-slate-100 rounded text-slate-400 transition-colors cursor-not-allowed opacity-50">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
                 </button>
              </div>
           </div>
        </div>

      </div>
    </div>
  );
};
