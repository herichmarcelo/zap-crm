import { useState, useEffect, useCallback } from 'react';
import { Plus, RefreshCw, ChevronDown, MessageSquare, FastForward, Rocket, Repeat, Key, X } from 'lucide-react';
import { MessageTemplateEditor } from '../components/message-templates/MessageTemplateEditor';
import { TemplateListItem, type TemplateListRow } from '../components/message-templates/TemplateListItem';
import { SystemModal } from '../components/SystemModal';
import { API_URL, authHeaders } from '../config';
import { useCRM } from '../context/CRMContext';

type TemplateRow = TemplateListRow;

type MessageTemplatesProps = {
  onEditTemplate?: (id: number) => void;
};

function formatTemplateDate(iso: string) {
  try {
    return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return '—';
  }
}

function mediaLabel(m: string) {
  const s = String(m || '').toLowerCase();
  if (s === 'image') return 'Foto';
  if (s === 'video') return 'Vídeo';
  return 'Só texto';
}

export const MessageTemplates = ({ onEditTemplate }: MessageTemplatesProps) => {
  const { socket } = useCRM();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [drawerStep, setDrawerStep] = useState<'pick' | 'edit'>('pick');
  const [selectedType, setSelectedType] = useState<string>('atendimento');
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TemplateRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadTemplates = useCallback(async () => {
    setLoadingTemplates(true);
    try {
      const res = await fetch(`${API_URL}/chat/message-templates`, {
        headers: authHeaders(false),
      });
      if (!res.ok) throw new Error('Falha ao carregar');
      const data = await res.json();
      setTemplates(Array.isArray(data) ? data : []);
    } catch {
      setTemplates([]);
    } finally {
      setLoadingTemplates(false);
    }
  }, []);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  useEffect(() => {
    if (!socket) return;
    const onTemplatesUpdated = () => {
      void loadTemplates();
    };
    socket.on('messageTemplatesUpdated', onTemplatesUpdated);
    return () => {
      socket.off('messageTemplatesUpdated', onTemplatesUpdated);
    };
  }, [socket, loadTemplates]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const openDrawer = () => {
    setDrawerStep('pick');
    setIsModalOpen(true);
  };

  const closeDrawer = () => {
    setIsModalOpen(false);
    setDrawerStep('pick');
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`${API_URL}/chat/message-templates/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Falha ao apagar');
      setDeleteTarget(null);
      setToast('Modelo removido com sucesso.');
      void loadTemplates();
    } catch {
      setToast('Não foi possível apagar o modelo.');
    } finally {
      setDeleting(false);
    }
  };

  const subtitle =
    loadingTemplates
      ? 'Carregando modelos…'
      : templates.length === 0
        ? 'Nenhum modelo encontrado'
        : `${templates.length} modelo${templates.length === 1 ? '' : 's'} cadastrado${templates.length === 1 ? '' : 's'}`;

  return (
    <div className="flex flex-col h-full bg-white relative animate-in fade-in duration-500 overflow-hidden">
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-[200] px-4 py-3 rounded-xl bg-emerald-600 text-white text-sm font-bold shadow-lg animate-in slide-in-from-bottom-2"
        >
          {toast}
        </div>
      )}

      {/* Header Section */}
      <div className="px-8 py-6 shrink-0 flex items-center justify-between bg-white border-b border-slate-100 pb-4">
        <div>
          <h1 className="text-[28px] leading-tight font-black text-slate-800 tracking-tight mb-1">
            Modelos de mensagem
          </h1>
          <p className="text-[13px] text-slate-500 font-medium">{subtitle}</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void loadTemplates()}
            disabled={loadingTemplates}
            className="h-10 px-5 border border-slate-300 hover:bg-slate-50 active:scale-95 transition-all text-slate-700 rounded-full font-bold text-sm shadow-sm flex items-center gap-2 disabled:opacity-60"
          >
            <RefreshCw
              className={`w-4 h-4 text-slate-500 stroke-[2px] ${loadingTemplates ? 'animate-spin' : ''}`}
            />{' '}
            Sincronizar
          </button>
          <button
            type="button"
            onClick={openDrawer}
            className="h-10 px-6 bg-emerald-600 hover:bg-emerald-700 active:scale-95 transition-all text-white rounded-full font-bold text-sm shadow-sm flex items-center gap-2"
          >
            <Plus className="w-4 h-4 text-white stroke-[3px]" /> Novo
          </button>
          <button
            type="button"
            onClick={() => void loadTemplates()}
            className="w-10 h-10 flex items-center justify-center border border-slate-300 rounded-full text-slate-500 hover:bg-slate-50 hover:text-slate-800 active:scale-95 transition-all"
            aria-label="Atualizar lista"
          >
            <RefreshCw className={`w-4 h-4 ${loadingTemplates ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Action Bar */}
      <div className="px-8 py-4 border-b border-slate-100 shrink-0 flex items-center bg-white shadow-sm z-10 gap-4">
        <div className="relative w-64">
          <input
            type="text"
            placeholder="Digite para pesquisar..."
            className="w-full h-10 pl-4 pr-10 rounded-lg border border-slate-300 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition-all text-sm placeholder:text-slate-400"
          />
        </div>

        <div className="relative w-48">
          <div className="h-10 px-4 rounded-lg border border-slate-300 flex items-center justify-between text-sm text-slate-600 bg-white cursor-pointer hover:border-slate-400 transition-colors">
            <span>Todos os tipos</span>
            <ChevronDown className="w-4 h-4 text-slate-400" />
          </div>
        </div>

        <div className="relative w-48">
          <div className="h-10 px-4 rounded-lg border border-slate-300 flex items-center justify-between text-sm text-slate-600 bg-white cursor-pointer hover:border-slate-400 transition-colors">
            <span>Todos os canais</span>
            <ChevronDown className="w-4 h-4 text-slate-400" />
          </div>
        </div>

        <div className="flex items-center gap-3 ml-4">
          <div className="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" className="sr-only peer" />
            <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
            <span className="ml-3 text-sm font-bold text-slate-700">Arquivados</span>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 bg-white flex flex-col min-h-0 overflow-hidden">
        {templates.length === 0 && !loadingTemplates ? (
          <div className="flex-1 flex flex-col items-center justify-center pb-20">
            <h2 className="text-xl font-black text-[#1e293b] tracking-tight">
              Nenhum modelo de mensagem encontrado
            </h2>
            <p className="text-sm text-slate-500 mt-2">Clique em &quot;Novo&quot; para criar o primeiro modelo.</p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-8 py-6">
            <div className="rounded-xl border border-slate-200 overflow-hidden shadow-sm">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Nome</th>
                    <th className="px-4 py-3 hidden md:table-cell">Tipo</th>
                    <th className="px-4 py-3 hidden lg:table-cell">Canal</th>
                    <th className="px-4 py-3 hidden sm:table-cell">Mídia</th>
                    <th className="px-4 py-3 text-right">Atualizado</th>
                    <th className="w-12 px-2 py-3" aria-label="Ações" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {templates.map((t) => (
                    <TemplateListItem
                      key={t.id}
                      template={t}
                      formatDate={formatTemplateDate}
                      mediaLabel={mediaLabel}
                      onEdit={(id) => onEditTemplate?.(id)}
                      onDeleteClick={(row) => setDeleteTarget(row)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Template Type Selection Drawer */}
      <div
        className={`absolute inset-y-0 right-0 bg-white shadow-2xl border-l border-slate-200 transform transition-all duration-300 ease-out z-50 flex flex-col ${
          drawerStep === 'edit' ? 'w-[min(1120px,100vw)]' : 'w-[550px]'
        } ${isModalOpen ? 'translate-x-0' : 'translate-x-full'}`}
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 shrink-0">
          <h2 className="text-[16px] font-bold text-slate-800 ml-2">
            {drawerStep === 'edit' ? 'Novo modelo — editor' : 'Modelo de mensagem'}
          </h2>
          <button onClick={closeDrawer} className="text-slate-400 hover:text-slate-600 transition-colors p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {drawerStep === 'edit' ? (
          <div className="flex-1 min-h-0 flex flex-col px-6 py-4 overflow-hidden">
            <MessageTemplateEditor
              templateType={selectedType}
              onBack={() => setDrawerStep('pick')}
              onSaved={() => {
                closeDrawer();
                setToast('Modelo salvo com sucesso!');
                void loadTemplates();
              }}
            />
          </div>
        ) : (
          <>
            {/* Drawer Content */}
            <div className="flex-1 overflow-y-auto p-8 pt-6 w-full">
              <p className="text-[13px] font-medium text-slate-500 mb-6">
                Selecione o tipo do novo modelo de mensagem
              </p>

              <div className="flex flex-col gap-4">
                {/* Option: Atendimento */}
                <div
                  onClick={() => setSelectedType('atendimento')}
                  className={`p-5 rounded-xl border-2 flex items-start gap-5 cursor-pointer transition-all ${selectedType === 'atendimento' ? 'border-indigo-600 bg-indigo-50/30' : 'border-slate-200 hover:border-indigo-300'}`}
                >
                  <div
                    className={`w-12 h-12 rounded-lg flex flex-shrink-0 items-center justify-center ${selectedType === 'atendimento' ? 'bg-white text-indigo-600 shadow-sm border border-indigo-100' : 'bg-slate-100 text-slate-500'}`}
                  >
                    <MessageSquare className="w-5 h-5 stroke-[2px]" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-[15px] font-bold text-slate-800 mb-1">Atendimento</h3>
                    <p className="text-[13px] leading-relaxed text-slate-500 pr-12">
                      Utilizado para iniciar ou reiniciar um atendimento via WhatsApp.
                    </p>
                  </div>
                  <div className="flex items-center h-12">
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${selectedType === 'atendimento' ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'}`}
                    >
                      {selectedType === 'atendimento' && <div className="w-2 h-2 bg-white rounded-full"></div>}
                    </div>
                  </div>
                </div>

                {/* Option: Resposta rápida */}
                <div
                  onClick={() => setSelectedType('resposta_rapida')}
                  className={`p-5 rounded-xl border-2 flex items-start gap-5 cursor-pointer transition-all ${selectedType === 'resposta_rapida' ? 'border-indigo-600 bg-indigo-50/30' : 'border-slate-200 hover:border-indigo-300'}`}
                >
                  <div
                    className={`w-12 h-12 rounded-lg flex flex-shrink-0 items-center justify-center ${selectedType === 'resposta_rapida' ? 'bg-white text-indigo-600 shadow-sm border border-indigo-100' : 'bg-slate-100 text-slate-500'}`}
                  >
                    <FastForward className="w-5 h-5 stroke-[2px]" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-[15px] font-bold text-slate-800 mb-1">Resposta rápida</h3>
                    <p className="text-[13px] leading-relaxed text-slate-500 pr-12">
                      Utilizado durante uma conversa em andamento para agilizar o tempo de atendimento.
                    </p>
                  </div>
                  <div className="flex items-center h-12">
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${selectedType === 'resposta_rapida' ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'}`}
                    >
                      {selectedType === 'resposta_rapida' && <div className="w-2 h-2 bg-white rounded-full"></div>}
                    </div>
                  </div>
                </div>

                {/* Option: Campanha */}
                <div
                  onClick={() => setSelectedType('campanha')}
                  className={`p-5 rounded-xl border-2 flex items-start gap-5 cursor-pointer transition-all ${selectedType === 'campanha' ? 'border-indigo-600 bg-indigo-50/30' : 'border-slate-200 hover:border-indigo-300'}`}
                >
                  <div
                    className={`w-12 h-12 rounded-lg flex flex-shrink-0 items-center justify-center ${selectedType === 'campanha' ? 'bg-white text-indigo-600 shadow-sm border border-indigo-100' : 'bg-slate-100 text-slate-500'}`}
                  >
                    <Rocket className="w-5 h-5 stroke-[2px]" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-[15px] font-bold text-slate-800 mb-1">Campanha</h3>
                    <p className="text-[13px] leading-relaxed text-slate-500 pr-12">
                      Utilizado para disparo em massa de mensagens. Permite o uso de imagens, vídeos e documentos.
                    </p>
                  </div>
                  <div className="flex items-center h-12">
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${selectedType === 'campanha' ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'}`}
                    >
                      {selectedType === 'campanha' && <div className="w-2 h-2 bg-white rounded-full"></div>}
                    </div>
                  </div>
                </div>

                {/* Option: Sequência */}
                <div
                  onClick={() => setSelectedType('sequencia')}
                  className={`p-5 rounded-xl border-2 flex items-start gap-5 cursor-pointer transition-all ${selectedType === 'sequencia' ? 'border-indigo-600 bg-indigo-50/30' : 'border-slate-200 hover:border-indigo-300'}`}
                >
                  <div
                    className={`w-12 h-12 rounded-lg flex flex-shrink-0 items-center justify-center ${selectedType === 'sequencia' ? 'bg-white text-indigo-600 shadow-sm border border-indigo-100' : 'bg-slate-100 text-slate-500'}`}
                  >
                    <Repeat className="w-5 h-5 stroke-[2px]" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-[15px] font-bold text-slate-800 mb-1">Sequência</h3>
                    <p className="text-[13px] leading-relaxed text-slate-500 pr-12">
                      Utilizado no envio de sequências utilizando WhatsApp, Instagram ou Messenger.
                    </p>
                  </div>
                  <div className="flex items-center h-12">
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${selectedType === 'sequencia' ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'}`}
                    >
                      {selectedType === 'sequencia' && <div className="w-2 h-2 bg-white rounded-full"></div>}
                    </div>
                  </div>
                </div>

                {/* Option: Autenticação */}
                <div
                  onClick={() => setSelectedType('autenticacao')}
                  className={`p-5 rounded-xl border-2 flex items-start gap-5 cursor-pointer transition-all ${selectedType === 'autenticacao' ? 'border-indigo-600 bg-indigo-50/30' : 'border-slate-200 hover:border-indigo-300'}`}
                >
                  <div
                    className={`w-12 h-12 rounded-lg flex flex-shrink-0 items-center justify-center ${selectedType === 'autenticacao' ? 'bg-white text-indigo-600 shadow-sm border border-indigo-100' : 'bg-slate-100 text-slate-500'}`}
                  >
                    <Key className="w-5 h-5 stroke-[2px]" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-[15px] font-bold text-slate-800 mb-1">Autenticação</h3>
                    <p className="text-[13px] leading-relaxed text-slate-500 pr-12">
                      Utilizado para disparo de mensagens de autenticação.
                    </p>
                  </div>
                  <div className="flex items-center h-12">
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${selectedType === 'autenticacao' ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'}`}
                    >
                      {selectedType === 'autenticacao' && <div className="w-2 h-2 bg-white rounded-full"></div>}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-6 border-t border-slate-100 flex items-center justify-end gap-3 bg-white shrink-0">
              <button
                type="button"
                onClick={closeDrawer}
                className="px-6 py-2.5 rounded-full text-sm font-bold text-slate-600 hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => setDrawerStep('edit')}
                className="px-8 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-full text-sm font-bold shadow-sm transition-all"
              >
                Continuar
              </button>
            </div>
          </>
        )}
      </div>

      {/* Backdrop */}
      {isModalOpen && (
        <div
          className="absolute inset-0 bg-slate-900/10 z-40 backdrop-blur-[1px] animate-in fade-in duration-300"
          onClick={closeDrawer}
        ></div>
      )}

      <SystemModal
        open={Boolean(deleteTarget)}
        variant="confirm"
        title="Excluir modelo?"
        message={
          deleteTarget
            ? `Atenção: Você está prestes a apagar o modelo "${deleteTarget.name}". Esta ação é irreversível.`
            : ''
        }
        confirmLabel={deleting ? 'Apagando…' : 'Sim, apagar'}
        cancelLabel="Cancelar"
        danger
        confirmDisabled={deleting}
        cancelDisabled={deleting}
        cancelClassName="h-10 px-4 rounded-lg text-sm font-medium bg-slate-200 hover:bg-slate-300 text-slate-700 transition-all disabled:opacity-50 disabled:pointer-events-none"
        confirmClassName="h-10 px-5 rounded-lg text-sm font-bold bg-red-600 hover:bg-red-700 text-white shadow-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        onClose={() => {
          if (deleting) return;
          setDeleteTarget(null);
        }}
        onConfirm={() => void executeDelete()}
      />
    </div>
  );
};
