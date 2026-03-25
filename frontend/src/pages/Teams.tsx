import { useState } from 'react';
import { Search, Plus, RefreshCw, X } from 'lucide-react';

// Mock data structured for alphabetic grouping
const teamsData = [
  {
    letter: 'A',
    teams: [
      { id: 1, name: 'Atendimento a profissional', usersCount: 1, isDefault: false }
    ]
  },
  {
    letter: 'G',
    teams: [
      { id: 2, name: 'Geral', usersCount: 1, isDefault: true }
    ]
  },
  {
    letter: 'O',
    teams: [
      { id: 3, name: 'Orçamentos', usersCount: 1, isDefault: false },
      { id: 4, name: 'Outros assuntos', usersCount: 1, isDefault: false }
    ]
  },
  {
    letter: 'S',
    teams: [
      { id: 5, name: 'Serviços', usersCount: 1, isDefault: false }
    ]
  }
];

export const Teams = () => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [accessLevel, setAccessLevel] = useState('todas');

  return (
    <div className="flex flex-col h-full bg-white relative animate-in fade-in duration-500 overflow-hidden">
      
      {/* Header Section */}
      <div className="px-8 py-6 shrink-0 flex items-center justify-between bg-white border-b border-slate-100 pb-4">
         <div>
           <h1 className="text-[28px] leading-tight font-black text-slate-800 tracking-tight mb-1">Equipes</h1>
           <p className="text-[13px] text-slate-500 font-medium">5 equipes encontradas</p>
         </div>
      </div>

      {/* Action Bar */}
      <div className="px-8 py-4 border-b border-slate-200 shrink-0 flex items-center justify-between bg-white">
         <div className="flex items-center gap-4 flex-1">
            <div className="relative w-72">
               <input 
                 type="text" 
                 placeholder="Pesquisar" 
                 className="w-full h-10 pl-4 pr-10 rounded-full border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm placeholder:text-slate-400"
               />
               <Search className="w-4 h-4 text-slate-400 absolute right-4 top-3" />
            </div>
            
            <div className="h-10 px-4 rounded-full border border-slate-300 flex items-center gap-2 text-sm text-slate-500 w-64 bg-white cursor-pointer hover:bg-slate-50 transition-colors">
               <span className="font-medium whitespace-nowrap">Canais:</span>
               <div className="flex-1"></div>
            </div>
         </div>
         
         <div className="flex items-center gap-3">
            <button 
                onClick={() => setIsDrawerOpen(true)}
                className="h-10 px-6 bg-indigo-600 hover:bg-indigo-700 active:scale-95 transition-all text-white rounded-full font-bold text-sm shadow-sm flex items-center gap-2"
            >
               <Plus className="w-4 h-4 text-white stroke-[3px]" /> Novo
            </button>
            <button className="w-10 h-10 flex items-center justify-center border border-slate-300 rounded-full text-slate-500 hover:bg-slate-50 hover:text-slate-800 active:scale-95 transition-all">
               <RefreshCw className="w-4 h-4" />
            </button>
         </div>
      </div>

      {/* Content List */}
      <div className="flex-1 overflow-auto bg-white">
          <div className="flex flex-col">
             {teamsData.map((group) => (
                <div key={group.letter}>
                    
                    {/* Alphabet HeaderRow */}
                    <div className="px-8 py-2 bg-slate-50/80 border-b border-slate-100 border-t mt-4 flex items-center first:mt-0 first:border-top-0">
                       <span className="text-[13px] font-bold text-slate-500">{group.letter}</span>
                    </div>

                    {/* Team Rows */}
                    {group.teams.map((team) => (
                       <div key={team.id} className="px-8 py-4 border-b border-slate-100 flex items-center justify-between hover:bg-slate-50 transition-colors cursor-pointer group/row">
                           <div className="flex items-center gap-4">
                              <div className="w-10 h-10 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-sm font-bold shadow-inner uppercase tracking-wider">
                                  {team.name.substring(0,2)}
                              </div>
                              <div className="flex flex-col">
                                 <span className="text-[14px] font-bold text-slate-800 group-hover/row:text-indigo-600 transition-colors">{team.name}</span>
                                 <span className="text-[12px] font-medium text-slate-500 mt-0.5">{team.usersCount} usuário{(team.usersCount !== 1) ? 's' : ''}</span>
                              </div>
                           </div>
                           
                           <div className="flex items-center">
                               {team.isDefault && (
                                   <span className="bg-slate-100 text-slate-700 border border-slate-200 px-3 py-1 rounded-full text-[11px] font-bold shadow-sm inline-block">
                                      Padrão
                                   </span>
                               )}
                           </div>
                       </div>
                    ))}
                </div>
             ))}
          </div>

          <div className="py-6 flex justify-center text-xs font-bold text-slate-500 gap-4 opacity-50">
             1-5 de 5
             <div className="flex items-center gap-2">
                 <span>&lt;</span>
                 <span>&gt;</span>
             </div>
          </div>
      </div>

      {/* Right Drawer Overlay */}
      <div 
         className={`absolute inset-y-0 right-0 w-[550px] bg-white shadow-2xl border-l border-slate-200 transform transition-transform duration-300 ease-out z-50 flex flex-col ${isDrawerOpen ? 'translate-x-0' : 'translate-x-full'}`}
      >
          {/* Drawer Header */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-end bg-slate-50/50">
             <button onClick={() => setIsDrawerOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors p-1">
                 <X className="w-5 h-5" />
             </button>
          </div>

          {/* Drawer Content */}
          <div className="flex-1 overflow-y-auto p-8 pt-6">
              
              <div className="mb-6">
                  <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Nome *</label>
                  <input type="text" className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm" />
              </div>

              <div className="mb-8 flex items-start justify-between">
                  <div>
                      <h3 className="text-[14px] font-bold text-slate-800 mb-0.5">Equipe padrão</h3>
                      <p className="text-[12px] text-slate-500 pr-12 leading-relaxed">Será atribuído a um atendimento quando não for possível determinar a equipe correta.</p>
                  </div>
                  <div className="relative inline-flex items-center cursor-pointer mt-1">
                      <input type="checkbox" className="sr-only peer" />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                  </div>
              </div>

              <div className="mb-8 flex items-center justify-between gap-4">
                  <div>
                      <h3 className="text-[14px] font-bold text-slate-800 mb-0.5">Canal da equipe</h3>
                      <p className="text-[12px] text-slate-500 leading-relaxed">Defina o canal que a equipe terá acesso</p>
                  </div>
                  <select className="h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 transition-all text-sm text-slate-700 min-w-[180px] bg-white">
                      <option>Todos os canais</option>
                  </select>
              </div>

              <div className="mb-8">
                  <h3 className="text-[14px] font-bold text-slate-800 mb-0.5">Acesso aos atendimentos</h3>
                  <p className="text-[12px] text-slate-500 mb-4 leading-relaxed">Defina abaixo quem poderá visualizar os atendimentos dessa equipe após o início do atendimento</p>
                  
                  <div className="flex flex-col gap-0 border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50">
                      
                      {/* Option Todas */}
                      <label className="flex items-start gap-4 p-4 cursor-pointer hover:bg-slate-50 transition-colors border-b border-slate-200 last:border-0 relative">
                          <div className="flex-1">
                              <span className="block text-[14px] font-bold text-slate-800 mb-0.5">Todas</span>
                              <span className="block text-[12px] text-slate-500 leading-relaxed">Visível aos usuários desta equipe na aba Outros e a todos os usuários na aba Concluídos.</span>
                          </div>
                          <div className="mt-1 flex-shrink-0 relative flex items-center justify-center">
                              <input type="radio" name="acesso" value="todas" checked={accessLevel === 'todas'} onChange={() => setAccessLevel('todas')} className="peer sr-only" />
                              <div className="w-4 h-4 rounded-full border border-slate-300 peer-checked:border-[5px] peer-checked:border-indigo-600 transition-all"></div>
                          </div>
                      </label>

                      {/* Option Equipe */}
                      <label className="flex items-start gap-4 p-4 cursor-pointer hover:bg-slate-50 transition-colors border-b border-slate-200 last:border-0 relative">
                          <div className="flex-1">
                              <span className="block text-[14px] font-bold text-slate-800 mb-0.5">Equipe</span>
                              <span className="block text-[12px] text-slate-500 leading-relaxed">Visível apenas aos usuários desta equipe nas abas Outros e Concluídos.</span>
                          </div>
                          <div className="mt-1 flex-shrink-0 relative flex items-center justify-center">
                              <input type="radio" name="acesso" value="equipe" checked={accessLevel === 'equipe'} onChange={() => setAccessLevel('equipe')} className="peer sr-only" />
                              <div className="w-4 h-4 rounded-full border border-slate-300 peer-checked:border-[5px] peer-checked:border-indigo-600 transition-all"></div>
                          </div>
                      </label>

                      {/* Option Atendente */}
                      <label className="flex items-start gap-4 p-4 cursor-pointer hover:bg-slate-50 transition-colors border-b border-slate-200 last:border-0 relative">
                          <div className="flex-1">
                              <span className="block text-[14px] font-bold text-slate-800 mb-0.5">Atendente</span>
                              <span className="block text-[12px] text-slate-500 leading-relaxed">Visível apenas ao atendente da conversa e aos supervisores desta equipe nas abas Outros e Concluídos.</span>
                          </div>
                          <div className="mt-1 flex-shrink-0 relative flex items-center justify-center">
                              <input type="radio" name="acesso" value="atendente" checked={accessLevel === 'atendente'} onChange={() => setAccessLevel('atendente')} className="peer sr-only" />
                              <div className="w-4 h-4 rounded-full border border-slate-300 peer-checked:border-[5px] peer-checked:border-indigo-600 transition-all"></div>
                          </div>
                      </label>

                  </div>
              </div>

              <div className="mb-4">
                  <h3 className="text-[16px] font-bold text-slate-800 mb-0.5">Usuários</h3>
                  <p className="text-[12px] text-slate-500 mb-4 leading-relaxed">Defina em quais usuários poderão atender aos clientes nessa equipe</p>
                  
                  <div className="flex items-center justify-between py-2">
                       <span className="text-[13px] font-bold text-slate-700">Herich Marcelo</span>
                       
                       <div className="flex items-center gap-6">
                           <div className="flex items-center gap-2">
                               <div className="relative inline-flex items-center cursor-pointer">
                                  <input type="checkbox" className="sr-only peer" />
                                  <div className="w-8 h-4 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-indigo-600"></div>
                               </div>
                               <span className="text-[12px] font-bold text-slate-600">Usuário</span>
                           </div>
                           <div className="flex items-center gap-2">
                               <div className="relative inline-flex items-center cursor-pointer">
                                  <input type="checkbox" className="sr-only peer" />
                                  <div className="w-8 h-4 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-indigo-600"></div>
                               </div>
                               <span className="text-[12px] font-bold text-slate-600">Supervisor</span>
                           </div>
                       </div>
                  </div>
              </div>

          </div>

          {/* Drawer Footer */}
          <div className="p-6 border-t border-slate-100 flex items-center justify-end bg-white">
             <button className="px-8 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white rounded-full text-sm font-bold shadow-sm transition-all">
                Salvar
             </button>
          </div>
      </div>

      {/* Backdrop */}
      {isDrawerOpen && (
          <div 
             className="absolute inset-0 bg-slate-900/10 z-40 backdrop-blur-[1px] animate-in fade-in duration-300"
             onClick={() => setIsDrawerOpen(false)}
          ></div>
      )}

    </div>
  );
};
