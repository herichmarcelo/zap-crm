import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, Clock, Globe2, MessageCircle, MessageSquare } from 'lucide-react';
import { BusinessHours } from '../BusinessHours';

export type CompanyTab = 'general' | 'account' | 'hours' | 'channels';

type SettingsCompanyPageProps = {
  initialTab?: CompanyTab;
  onBack: () => void;
  onOpenWhatsApp: () => void;
  onOpenTelegram: () => void;
  /** Configuração Shopee Open Platform (página dedicada) */
  onOpenShopee: () => void;
  /** Abre a página dedicada Configurações Gerais (fuso, hora 24h, tema). */
  onOpenGeneralSettings: () => void;
};

export function SettingsCompanyPage({
  initialTab = 'account',
  onBack,
  onOpenWhatsApp,
  onOpenTelegram,
  onOpenShopee,
  onOpenGeneralSettings,
}: SettingsCompanyPageProps) {
  const [tab, setTab] = useState<CompanyTab>(initialTab);
  useEffect(() => setTab(initialTab), [initialTab]);

  return (
    <div className="flex h-full min-h-0 bg-white dark:bg-slate-950 animate-in fade-in duration-500 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
      <div className="w-[300px] shrink-0 border-r border-slate-100 dark:border-slate-800 flex flex-col bg-white dark:bg-slate-900">
        <div className="p-6 pb-4 border-b border-slate-100">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-sm font-bold mb-4 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar
          </button>
          <h1 className="text-[22px] leading-tight font-black text-slate-800 tracking-tight">
            Configurações da empresa
          </h1>
          <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-1">Conta, horários e canais</p>
        </div>

        <div className="flex flex-col mt-2">
          <button
            type="button"
            onClick={() => setTab('general')}
            className={`flex gap-4 p-4 text-left border-l-[3px] transition-all hover:bg-slate-50 dark:hover:bg-slate-800/80 ${
              tab === 'general' ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30' : 'border-transparent'
            }`}
          >
            <Globe2 className={`w-5 h-5 shrink-0 ${tab === 'general' ? 'text-emerald-600' : 'text-slate-400'}`} />
            <div>
              <h3 className={`text-sm font-bold mb-0.5 ${tab === 'general' ? 'text-emerald-800 dark:text-emerald-300' : 'text-slate-700 dark:text-slate-200'}`}>
                Configurações gerais
              </h3>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 leading-snug">Abrir central de fuso, hora e tema</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTab('account')}
            className={`flex gap-4 p-4 text-left border-l-[3px] transition-all hover:bg-slate-50 ${
              tab === 'account' ? 'border-emerald-600 bg-emerald-50/50' : 'border-transparent'
            }`}
          >
            <Building2 className={`w-5 h-5 shrink-0 ${tab === 'account' ? 'text-emerald-600' : 'text-slate-400'}`} />
            <div>
              <h3 className={`text-sm font-bold mb-0.5 ${tab === 'account' ? 'text-emerald-800' : 'text-slate-700'}`}>
                Conta
              </h3>
              <p className="text-[12px] text-slate-500 leading-snug">Dados da empresa e contato</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTab('hours')}
            className={`flex gap-4 p-4 text-left border-l-[3px] transition-all hover:bg-slate-50 ${
              tab === 'hours' ? 'border-emerald-600 bg-emerald-50/50' : 'border-transparent'
            }`}
          >
            <Clock className={`w-5 h-5 shrink-0 ${tab === 'hours' ? 'text-emerald-600' : 'text-slate-400'}`} />
            <div>
              <h3 className={`text-sm font-bold mb-0.5 ${tab === 'hours' ? 'text-emerald-800' : 'text-slate-700'}`}>
                Horário de atendimento
              </h3>
              <p className="text-[12px] text-slate-500 leading-snug">Disponibilidade e mensagem fora do horário</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTab('channels')}
            className={`flex gap-4 p-4 text-left border-l-[3px] transition-all hover:bg-slate-50 ${
              tab === 'channels' ? 'border-emerald-600 bg-emerald-50/50' : 'border-transparent'
            }`}
          >
            <MessageCircle className={`w-5 h-5 shrink-0 ${tab === 'channels' ? 'text-emerald-600' : 'text-slate-400'}`} />
            <div>
              <h3 className={`text-sm font-bold mb-0.5 ${tab === 'channels' ? 'text-emerald-800' : 'text-slate-700'}`}>
                Canais
              </h3>
              <p className="text-[12px] text-slate-500 leading-snug">WhatsApp, Telegram e Shopee</p>
            </div>
          </button>
        </div>
      </div>

      <div className="flex-1 bg-[#F8FAFC] dark:bg-slate-950 overflow-auto flex justify-center min-h-0">
        <div className="w-full max-w-[840px] p-8 pb-24 relative">
          {tab === 'general' && (
            <div className="animate-in fade-in duration-300 max-w-lg">
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-2 mt-2">Configurações gerais</h2>
              <p className="text-[13px] text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">
                Fuso horário, formato de hora (12h/24h), tema claro/escuro e idioma estão na página dedicada{' '}
                <strong className="text-slate-700 dark:text-slate-300">Configurações Gerais</strong>, no menu Ajustes.
              </p>
              <button
                type="button"
                onClick={onOpenGeneralSettings}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg px-6 py-3 shadow-md transition-colors"
              >
                Abrir Configurações Gerais
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {tab === 'account' && (
            <div className="animate-in fade-in duration-300">
              <h2 className="text-xl font-bold text-slate-800 mb-8 mt-2">Conta</h2>

              <div className="mb-10">
                <h3 className="text-[15px] font-bold text-slate-700 mb-4">Dados da empresa</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                  <div>
                    <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Nome *</label>
                    <input
                      type="text"
                      defaultValue="NeoVolTI"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition-all text-sm text-slate-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Tipo da empresa *</label>
                    <select className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition-all text-sm text-slate-600 bg-white">
                      <option>MEI</option>
                      <option>LTDA</option>
                      <option>EI / Empresa Individual</option>
                      <option>Associação ou S/A</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Razão social</label>
                    <input
                      type="text"
                      defaultValue="NeoVolTI"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition-all text-sm text-slate-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-bold text-slate-700 mb-1.5">CNPJ</label>
                    <input
                      type="text"
                      placeholder="00.000.000/0000-00"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition-all text-sm placeholder:text-slate-300"
                    />
                  </div>
                </div>
              </div>

              <div className="h-px bg-slate-200 w-full my-8" />

              <div className="mb-10">
                <h3 className="text-[15px] font-bold text-slate-700 mb-4">Dados para contato</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                  <div>
                    <label className="block text-[13px] font-bold text-slate-700 mb-1.5">E-mail *</label>
                    <input
                      type="email"
                      defaultValue="hmsclinux@gmail.com"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition-all text-sm text-slate-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Telefone *</label>
                    <input
                      type="tel"
                      defaultValue="(45) 98820-6525"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition-all text-sm text-slate-600"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-10 flex items-center justify-end gap-3 border-t border-slate-200 pt-6">
                <button
                  type="button"
                  className="px-6 py-2.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-sm font-bold text-slate-800 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="px-8 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-bold shadow-sm transition-all"
                >
                  Salvar
                </button>
              </div>
            </div>
          )}

          {tab === 'hours' && <BusinessHours />}

          {tab === 'channels' && (
            <div className="animate-in fade-in duration-300">
              <h2 className="text-xl font-bold text-slate-800 mb-6 mt-2">Canais de atendimento</h2>
              <p className="text-sm text-slate-500 mb-8">
                Escolha um canal para configurar a integração com o NeoZap.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <button
                  type="button"
                  onClick={onOpenWhatsApp}
                  className="text-left rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all"
                >
                  <MessageSquare className="w-8 h-8 text-emerald-600 mb-3" />
                  <h3 className="font-bold text-slate-900 mb-1">WhatsApp</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Conector WhatsMiau, QR Code e instâncias.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={onOpenTelegram}
                  className="text-left rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all"
                >
                  <img src="/telegram.svg" alt="" className="w-8 h-8 mb-3 object-contain" />
                  <h3 className="font-bold text-slate-900 mb-1">Telegram Bot</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">Bot API oficial (BotFather).</p>
                </button>
                <button
                  type="button"
                  onClick={onOpenShopee}
                  className="text-left rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all"
                >
                  <img src="/shopee.webp" alt="" className="w-8 h-8 mb-3 object-contain" />
                  <h3 className="font-bold text-slate-900 mb-1">Shopee Open Platform</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Pedidos, logística e faturamento no funil.
                  </p>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
