import { useState } from 'react';
import { Building2, Clock, MessageCircle, Percent, Plus, MessageSquare } from 'lucide-react';
import { BusinessHours } from './BusinessHours';

export const AccountSettings = () => {
  const [activeTab, setActiveTab] = useState('conta');
  return (
    <div className="flex h-full bg-white animate-in fade-in duration-500">
      
      {/* Left Sidebar Menu */}
      <div className="w-[320px] shrink-0 border-r border-slate-100 flex flex-col bg-white">
          <div className="p-8 pb-4">
              <h1 className="text-[28px] leading-tight font-black text-slate-800 tracking-tight">Configurações</h1>
          </div>
          
          <div className="flex flex-col mt-4">
              
              <button 
                onClick={() => setActiveTab('conta')}
                className={`flex gap-4 p-5 text-left border-l-[3px] transition-all hover:bg-slate-50 ${activeTab === 'conta' ? 'border-indigo-600 bg-indigo-50/50' : 'border-transparent'}`}
              >
                  <Building2 className={`w-5 h-5 shrink-0 ${activeTab === 'conta' ? 'text-indigo-600' : 'text-slate-400'}`} />
                  <div>
                      <h3 className={`text-sm font-bold mb-0.5 ${activeTab === 'conta' ? 'text-indigo-600' : 'text-slate-700'}`}>Conta</h3>
                      <p className="text-[12px] text-slate-500 leading-snug">Defina seus dados e da sua empresa</p>
                  </div>
              </button>

              <button 
                onClick={() => setActiveTab('horario')}
                className={`flex gap-4 p-5 text-left border-l-[3px] transition-all hover:bg-slate-50 ${activeTab === 'horario' ? 'border-indigo-600 bg-indigo-50/50' : 'border-transparent'}`}
              >
                  <Clock className={`w-5 h-5 shrink-0 ${activeTab === 'horario' ? 'text-indigo-600' : 'text-slate-400'}`} />
                  <div>
                      <h3 className={`text-sm font-bold mb-0.5 ${activeTab === 'horario' ? 'text-indigo-600' : 'text-slate-700'}`}>Horário de atendimento</h3>
                      <p className="text-[12px] text-slate-500 leading-snug">Defina a disponibilidade de atendimento da sua empresa</p>
                  </div>
              </button>

              <button 
                onClick={() => setActiveTab('canais')}
                className={`flex gap-4 p-5 text-left border-l-[3px] transition-all hover:bg-slate-50 ${activeTab === 'canais' ? 'border-indigo-600 bg-indigo-50/50' : 'border-transparent'}`}
              >
                  <MessageCircle className={`w-5 h-5 shrink-0 ${activeTab === 'canais' ? 'text-indigo-600' : 'text-slate-400'}`} />
                  <div>
                      <h3 className={`text-sm font-bold mb-0.5 ${activeTab === 'canais' ? 'text-indigo-600' : 'text-slate-700'}`}>Canais de atendimento</h3>
                      <p className="text-[12px] text-slate-500 leading-snug">Configure seus canais de atendimento</p>
                  </div>
              </button>

              <button 
                onClick={() => setActiveTab('consumo')}
                className={`flex gap-4 p-5 text-left border-l-[3px] transition-all hover:bg-slate-50 ${activeTab === 'consumo' ? 'border-indigo-600 bg-indigo-50/50' : 'border-transparent'}`}
              >
                  <Percent className={`w-5 h-5 shrink-0 ${activeTab === 'consumo' ? 'text-indigo-600' : 'text-slate-400'}`} />
                  <div>
                      <h3 className={`text-sm font-bold mb-0.5 ${activeTab === 'consumo' ? 'text-indigo-600' : 'text-slate-700'}`}>Consumo de conversas</h3>
                      <p className="text-[12px] text-slate-500 leading-snug">Gerencie a utilização de conversas dos canais de atendimento</p>
                  </div>
              </button>

          </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 bg-[#F8FAFC] overflow-auto flex justify-center">
         <div className="w-full max-w-[800px] p-10 pb-24 relative">
             
             {activeTab === 'conta' && (
               <div className="animate-in fade-in duration-300">
                    <h2 className="text-xl font-bold text-slate-800 mb-8 mt-2">Conta</h2>

                    {/* Dados da empresa Section */}
                    <div className="mb-10">
                        <h3 className="text-[15px] font-bold text-slate-700 mb-4">Dados da empresa</h3>
                        
                        <div className="grid grid-cols-2 gap-x-6 gap-y-5">
                            <div>
                                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Nome *</label>
                                <input type="text" defaultValue="NeoVolTI" className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm text-slate-600" />
                            </div>
                            <div>
                                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Tipo da empresa *</label>
                                <select className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm text-slate-600 bg-white">
                                    <option>MEI</option>
                                    <option>LTDA</option>
                                    <option>EI / Empresa Individual</option>
                                    <option>Associação ou S/A</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Razão social</label>
                                <input type="text" defaultValue="NeoVolTI" className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm text-slate-600" />
                            </div>
                            <div>
                                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">CNPJ</label>
                                <input type="text" placeholder="00.000.000/0000-00" className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm text-slate-400 placeholder:text-slate-300" />
                            </div>
                            <div>
                                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Administrador *</label>
                                <select className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm text-slate-600 bg-white">
                                    <option>Herich Marcelo</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Situação da conta</label>
                                <select disabled className="w-full h-10 px-3 rounded-lg border border-slate-200 focus:outline-none transition-all text-sm text-slate-400 bg-slate-50">
                                    <option>Em teste</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <div className="h-px bg-slate-200 w-full my-8"></div>

                    {/* Dados para contato Section */}
                    <div className="mb-10">
                        <h3 className="text-[15px] font-bold text-slate-700 mb-4">Dados para contato</h3>
                        
                        <div className="grid grid-cols-2 gap-x-6 gap-y-5">
                            <div>
                                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Email *</label>
                                <div className="relative">
                                    <input type="email" defaultValue="hmsclinux@gmail.com" className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm text-slate-600" />
                                    <svg className="w-4 h-4 text-slate-400 absolute left-3 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                    </svg>
                                </div>
                            </div>
                            <div>
                                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Telefone *</label>
                                <div className="relative">
                                    <input type="tel" defaultValue="(45) 98820-6525" className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm text-slate-600" />
                                    <svg className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                    </svg>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="h-px bg-slate-200 w-full my-8"></div>

                    {/* Endereço Section */}
                    <div>
                        <h3 className="text-[15px] font-bold text-slate-700 mb-4">Endereço</h3>
                        
                        <div className="grid grid-cols-12 gap-x-6 gap-y-5">
                            <div className="col-span-3">
                                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Cep *</label>
                                <input type="text" className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm" />
                            </div>
                            <div className="col-span-9">
                                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Rua *</label>
                                <input type="text" className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm" />
                            </div>

                            <div className="col-span-5">
                                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Bairro *</label>
                                <input type="text" className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm" />
                            </div>
                            <div className="col-span-5">
                                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Estado *</label>
                                <input type="text" className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm" />
                            </div>
                            <div className="col-span-2">
                                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Número *</label>
                                <input type="text" className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm" />
                            </div>

                            <div className="col-span-5">
                                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Complemento</label>
                                <input type="text" className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm" />
                            </div>
                            <div className="col-span-7">
                                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Cidade *</label>
                                <input type="text" className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm" />
                            </div>
                        </div>
                    </div>

                    <div className="mt-12 flex items-center justify-end gap-3 border-t border-slate-200 pt-6">
                        <button className="px-6 py-2.5 rounded-full border border-slate-300 text-sm font-bold text-slate-600 hover:bg-slate-50 focus:outline-none transition-colors shadow-sm">
                            Cancelar
                        </button>
                        <button className="px-8 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white rounded-full text-sm font-bold shadow-sm transition-all focus:outline-none">
                            Salvar
                        </button>
                    </div>

               </div>
             )}

             {activeTab === 'horario' && <BusinessHours />}

             {activeTab === 'canais' && (
                 <div className="animate-in fade-in duration-300">
                    <h2 className="text-xl font-bold text-slate-800 mb-8 mt-2">Canais de atendimento</h2>

                    <div className="flex flex-wrap gap-5">
                        
                        {/* WhatsApp API Card */}
                        <div className="w-[300px] bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow">
                            <div className="flex items-center gap-2 mb-4">
                                <MessageSquare className="w-5 h-5 text-indigo-500" />
                                <span className="font-bold text-slate-800">WhatsApp</span>
                            </div>
                            
                            <div className="text-[13px] mb-4 space-y-1">
                                <div><span className="font-bold text-slate-700">Provedor:</span> <span className="text-slate-600">360Dialog</span> <span className="text-indigo-500 text-[12px]">(CloudAPI)</span></div>
                                <div><span className="font-bold text-slate-700">Limite:</span> <span className="text-slate-500">10000/24hrs</span></div>
                            </div>

                            <div className="flex gap-2 mb-4">
                                <span className="px-2 py-0.5 bg-blue-100 text-blue-600 text-[11px] font-bold rounded">Estável</span>
                                <span className="px-2 py-0.5 bg-indigo-500 text-white text-[11px] font-bold rounded">Demonstração</span>
                            </div>

                            <div className="flex items-center gap-2 text-[14px] text-slate-600">
                                <span className="w-5 h-5 flex items-center justify-center bg-green-100/50 rounded-full">
                                   <div className="w-2.5 h-2.5 rounded-full bg-green-500 border-2 border-white"></div>
                                </span>
                                (31) 97240-8841
                            </div>
                        </div>

                        {/* Dropdown Add Button Area */}
                        <div className="relative group">
                            <button className="w-10 h-10 bg-indigo-600 hover:bg-indigo-700 active:scale-95 transition-all text-white rounded-full flex items-center justify-center shadow-md">
                                <Plus className="w-5 h-5" />
                            </button>

                            {/* Hover Dropdown Menu */}
                            <div className="absolute top-12 left-0 w-64 bg-white rounded-lg shadow-xl border border-slate-100 py-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-10 transform translate-y-2 group-hover:translate-y-0">
                                <button className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-slate-50 transition-colors text-left text-[14px] text-slate-700">
                                    <MessageSquare className="w-4 h-4 text-slate-400" /> WhatsApp CloudAPI
                                </button>
                                <button className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-slate-50 transition-colors text-left text-[14px] text-slate-700">
                                    <MessageSquare className="w-4 h-4 text-slate-400" /> WhatsApp QRCode
                                </button>
                                <button className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-slate-50 transition-colors text-left text-[14px] text-slate-700">
                                    <div className="w-4 h-4 rounded-md border-2 border-slate-400"></div> Integrar com Instagram
                                </button>
                                <button className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-slate-50 transition-colors text-left text-[14px] text-slate-700">
                                    <div className="w-4 h-4 rounded-full border-2 border-slate-400"></div> Integrar com Messenger
                                </button>
                            </div>
                        </div>

                    </div>
                 </div>
             )}

             {activeTab === 'consumo' && (
                 <div className="flex flex-col items-center justify-center p-20 opacity-50 select-none animate-in fade-in duration-300">
                     <p className="text-lg font-bold text-slate-400">Página de consumo em construção</p>
                 </div>
             )}

         </div>
      </div>

    </div>
  );
};
