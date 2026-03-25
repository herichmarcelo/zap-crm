import React, { useEffect, useState } from 'react';
import { Camera, RefreshCw, AlertCircle, QrCode as QrCodeIcon, CheckCircle2, LogOut, Database, Download, Plus, Users, LayoutDashboard, Settings2, Trash2, Pencil, X } from 'lucide-react';
import { API_URL } from '../config';


export const Whatsmiau = () => {
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(Date.now());
  const [status, setStatus] = useState<string>('offline');
  const [ownerJid, setOwnerJid] = useState<string | null>(null);
  const [qrLoaded] = useState(true);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  
  // Instance management state
  const [instances, setInstances] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  /** ID técnico no WhatsMiau (`instanceId`), não o nome exibido — nunca assumir `main` se a instância real tem outro id. */
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newInstanceName, setNewInstanceName] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [apiKey, setApiKey] = useState<string>('');

  const [isEditInstanceModalOpen, setIsEditInstanceModalOpen] = useState(false);
  const [editingInstanceId, setEditingInstanceId] = useState<string>('');
  const [editInstanceName, setEditInstanceName] = useState('');
  const [savingInstanceName, setSavingInstanceName] = useState(false);
  const [storeResetBusy, setStoreResetBusy] = useState(false);

  const fetchInstances = async () => {
    try {
      const res = await fetch(`${API_URL}/chat/instances`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setInstances(data);
        setSelectedInstanceId((prev) => {
          const ids = new Set(
            data.map((x: { instanceId?: string }) => String(x?.instanceId ?? '').trim()).filter(Boolean),
          );
          const firstId = String(data[0]?.instanceId ?? data[0]?.instanceName ?? '').trim();
          if (!firstId) return prev;
          const prevTrim = String(prev ?? '').trim();
          if (!prevTrim || prevTrim === 'main' || !ids.has(prevTrim)) {
            return firstId;
          }
          return prevTrim;
        });
      }
    } catch (error) {
      console.error('Failed to fetch instances:', error);
    }
  };

  const fetchTeams = async () => {
    try {
      const res = await fetch(`${API_URL}/chat/teams`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setTeams(data);
        const def = data.find(t => t.isDefault);
        if (def) setSelectedTeamId(def.id.toString());
      }
    } catch (error) {
      console.error('Failed to fetch teams:', error);
    }
  };

  const fetchStatus = async () => {
    if (!selectedInstanceId) return;
    try {
      const res = await fetch(`${API_URL}/chat/status/${selectedInstanceId}`);
      const data = await res.json();
      
      if (data.state && (data.state.toLowerCase() === 'open' || data.state.toUpperCase() === 'CONNECTED')) {
          setStatus('connected');
          if (data.ownerJid) setOwnerJid(data.ownerJid);
      } else {
          setStatus('offline');
          setOwnerJid(null);
      }
    } catch (error) {
      setStatus('offline');
      setOwnerJid(null);
    }
  };

  useEffect(() => {
    fetchInstances();
    fetchTeams();
    const interval = setInterval(fetchInstances, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 3000);
    return () => clearInterval(interval);
  }, [selectedInstanceId]);

  useEffect(() => {
    let cancelled = false;
    let lastObjectUrl: string | null = null;

    async function loadQr() {
      if (!selectedInstanceId) return;

      setQrError(null);
      setQrUrl(null);

      try {
        const res = await fetch(`${API_URL}/chat/qr/${selectedInstanceId}?t=${refreshKey}`);
        if (!res.ok) {
          const txt = await res.text().catch(() => '');
          throw new Error(txt || `HTTP ${res.status}`);
        }

        // Alguns servidores (como o WhatsMiau local) não enviam corretamente o content-type.
        // Aqui tratamos qualquer resposta bem-sucedida como imagem binária.
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        lastObjectUrl = url;
        if (!cancelled) setQrUrl(url);
      } catch (e: any) {
        if (!cancelled) {
          const msg =
            typeof e?.message === 'string' && e.message.length > 200
              ? e.message.slice(0, 200) + '...'
              : e?.message || 'Falha ao carregar QR';
          setQrError(msg);
        }
      }
    }

    loadQr();

    return () => {
      cancelled = true;
      if (lastObjectUrl) URL.revokeObjectURL(lastObjectUrl);
    };
  }, [selectedInstanceId, refreshKey]);

  const handleCreateInstance = async (e: React.FormEvent) => {
    e.preventDefault();
    // name is now optional, defaults to Team Name, but backend handles numbering
    
    setLoading(true);
    try {
      const team = teams.find(t => t.id.toString() === selectedTeamId);
      const name = newInstanceName.trim() || team?.name || 'Instância';

      const res = await fetch(`${API_URL}/chat/instances`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          name,
          teamId: selectedTeamId ? parseInt(selectedTeamId) : undefined,
          apiKey: apiKey || undefined,
        })
      });
      
      if (!res.ok) throw new Error('Falha ao criar instância');

      setNewInstanceName('');
      setApiKey('');
      setIsModalOpen(false);
      await fetchInstances();
    } catch (error) {
      alert('Erro ao criar instância. Verifique se o serviço Go está rodando.');
      console.error('Failed to create instance:', error);
    }
    setLoading(false);
  };

  const handleDeleteInstance = async (e: React.MouseEvent, instanceId: string) => {
    e.stopPropagation(); // Don't select the instance when clicking delete
    if (!window.confirm('Tem certeza que deseja deletar esta instância? Esta ação é permanente.')) return;

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/chat/delete-instance/${encodeURIComponent(instanceId)}`, {
        method: 'POST',
      });
      if (!res.ok) {
        const msg = await res.text().catch(() => '');
        let detail = msg;
        try {
          const j = JSON.parse(msg);
          detail = j?.message ?? j?.error ?? msg;
        } catch {
          /* texto puro */
        }
        const baseMsg = detail || `Não foi possível excluir a instância (HTTP ${res.status}).`;
        if (
          window.confirm(
            `${baseMsg}\n\nDeseja remover apenas o registro local no NeoZap? (Útil para instâncias órfãs; o WhatsMiau pode ainda listar a sessão até ser encerrada no servidor.)`,
          )
        ) {
          const resLocal = await fetch(
            `${API_URL}/chat/delete-instance/${encodeURIComponent(instanceId)}?forceLocal=1`,
            { method: 'POST' },
          );
          if (!resLocal.ok) {
            const t2 = await resLocal.text().catch(() => '');
            alert(t2 || 'Falha ao remover registro local.');
            return;
          }
        } else {
          return;
        }
      }
      await fetchInstances();
      if (selectedInstanceId === instanceId) {
        setSelectedInstanceId('');
        setStatus('offline');
      }
    } catch (e) {
      console.error(e);
      alert('Falha de rede ao excluir a instância. Verifique se o CRM está no ar.');
    }
    setLoading(false);
  };

  const handleRefresh = () => {
    setLoading(true);
    setRefreshKey(Date.now());
    setTimeout(() => setLoading(false), 1000);
  };

  const handleDisconnect = async () => {
    if (!selectedInstanceId) return;
    setLoading(true);
    try {
      await fetch(`${API_URL}/chat/disconnect/${selectedInstanceId}`, { method: 'POST' });
      setStatus('offline');
      setOwnerJid(null);
      handleRefresh();
    } catch(e) {
      console.error(e);
    }
    setLoading(false);
  };

  /** Remove linhas whatsmeow_* no Postgres do conector (mesmo fluxo da exclusão de instância) e força novo QR. */
  const handleResetWhatsmeowStore = async () => {
    if (!selectedInstanceId) return;
    const ok = window.confirm(
      'Isso desconecta a sessão no WhatsMiau e apaga o store Postgres (whatsmeow_device + dados em cascata) ' +
        'para o número desta instância. Use quando aparecer erro de FK (whatsmeow_contacts / whatsmeow_device). ' +
        'Confirma?',
    );
    if (!ok) return;
    setStoreResetBusy(true);
    try {
      const res = await fetch(
        `${API_URL}/chat/instances/${encodeURIComponent(selectedInstanceId)}/reset-whatsmeow-store`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ confirm: 'RESET_WHATSMEOW_STORE' }),
        },
      );
      const txt = await res.text().catch(() => '');
      if (!res.ok) {
        let detail = txt;
        try {
          const j = JSON.parse(txt);
          detail = Array.isArray(j?.message) ? j.message.join(', ') : j?.message ?? j?.error ?? txt;
        } catch {
          /* ignore */
        }
        alert(detail || `Falha (HTTP ${res.status}). Verifique WHATSMEOW_STORE_DATABASE no .env do backend.`);
        return;
      }
      alert('Store limpo. Escaneie o QR de novo. Confirme WHATSMEOW_STORE_DATABASE se o erro persistir.');
      setStatus('offline');
      setOwnerJid(null);
      handleRefresh();
      await fetchStatus();
    } catch (e) {
      console.error(e);
      alert('Falha de rede ao resetar o store.');
    } finally {
      setStoreResetBusy(false);
    }
  };

  const handleSync = async () => {
    if (!selectedInstanceId) return;
    setSyncing(true);
    try {
      await fetch(`${API_URL}/chat/sync/${selectedInstanceId}`, { method: 'POST' });
    } catch(e) {
      console.error(e);
    }
    setTimeout(() => setSyncing(false), 2000);
  };

  const handleSaveInstanceName = async () => {
    if (!editingInstanceId || !editInstanceName.trim()) return;
    setSavingInstanceName(true);
    try {
      await fetch(`${API_URL}/chat/instances/${encodeURIComponent(editingInstanceId)}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editInstanceName.trim() }),
      });
      setIsEditInstanceModalOpen(false);
      setEditingInstanceId('');
      setEditInstanceName('');
      await fetchInstances();
    } catch (err) {
      console.error('Failed to update instance name', err);
    } finally {
      setSavingInstanceName(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#f8fafc] animate-in fade-in duration-500 font-sans">
      {/* Dynamic Header */}
      <div className="bg-white px-8 h-20 flex items-center justify-between border-b border-slate-200 shrink-0 sticky top-0 z-30">
         <div className="flex items-center gap-4">
           <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
             <QrCodeIcon className="w-5 h-5" />
           </div>
           <div>
            <h1 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2">
              Integração Nativa <span className="bg-emerald-100 text-emerald-700 text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest">WhatsMiau</span>
            </h1>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-tighter">Múltiplas Conexões Ativas</p>
           </div>
         </div>
      </div>

      <div className="flex-1 overflow-auto p-8 max-w-[1400px] mx-auto w-full">
         
         {/* Instances Section */}
         <div className="mb-10">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <LayoutDashboard className="w-5 h-5 text-slate-400" />
                <h3 className="text-lg font-black text-slate-700 tracking-tight">Suas Instâncias</h3>
              </div>
              <button 
                onClick={() => setIsModalOpen(true)}
                className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest hover:bg-indigo-700 hover:shadow-xl hover:shadow-indigo-600/20 transition-all active:scale-95"
              >
                <Plus className="w-4 h-4" /> Nova Instância
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
               {instances.length === 0 ? (
                 <div className="col-span-full py-12 border-2 border-dashed border-slate-200 rounded-[2rem] flex flex-col items-center justify-center text-slate-400 bg-white/50">
                    <p className="font-bold text-sm tracking-tight mb-1">Nenhuma instância cadastrada</p>
                    <p className="text-[10px] uppercase font-black tracking-widest">Inicie criando uma acima</p>
                 </div>
               ) : (
                 instances.map((inst) => {
                    const isConnected = inst.status === 'CONNECTED' || inst.status === 'OPEN' || !!inst.ownerJid;
                    return (
                      <div 
                        key={inst.instanceId}
                        onClick={() => setSelectedInstanceId(inst.instanceId)}
                        className={`group p-5 rounded-[2rem] border-2 transition-all cursor-pointer relative overflow-hidden ${
                          selectedInstanceId === inst.instanceId 
                          ? 'bg-white border-indigo-500 shadow-2xl shadow-indigo-500/10' 
                          : 'bg-white border-transparent hover:border-slate-200 shadow-sm'
                        }`}
                      >
                        <div className="flex items-start justify-between mb-3 relative z-10">
                           <div className={`p-3 rounded-2xl ${selectedInstanceId === inst.instanceId ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-50 text-slate-400'}`}>
                              <Users className="w-5 h-5" />
                           </div>
                           <div className="flex items-center gap-2">
                              {inst.existsInRemote === false && (
                                <span className="text-[9px] font-black text-rose-500 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-100 uppercase tracking-tighter">
                                  Órfã
                                </span>
                              )}
                              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)] animate-pulse' : 'bg-slate-300'}`}></div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingInstanceId(inst.instanceId);
                                  setEditInstanceName(inst.instanceName);
                                  setIsEditInstanceModalOpen(true);
                                }}
                                className="p-1.5 text-slate-300 hover:text-indigo-500 hover:bg-indigo-50 rounded-lg transition-all"
                                title="Editar Nome"
                              >
                                 <Pencil className="w-4 h-4 transition-transform group-hover:scale-110" />
                              </button>
                              <button 
                                onClick={(e) => handleDeleteInstance(e, inst.instanceId)}
                                className="p-1.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                                title="Deletar Instância"
                              >
                                 <Trash2 className="w-4 h-4 transition-transform group-hover:scale-110" />
                              </button>
                           </div>
                        </div>
                        <h4 className="font-black text-slate-800 truncate mb-0.5 pr-4">{inst.instanceName}</h4>
                        <div className="flex items-center gap-1.5 mb-2">
                           <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider border border-slate-200">
                             {inst.team?.name || 'Sem Equipe'}
                           </span>
                        </div>
                        <p className={`text-[10px] font-bold uppercase tracking-widest truncate ${isConnected ? 'text-emerald-500' : 'text-slate-400'}`}>
                           {isConnected ? 'Conectado' : 'Desconectado'}
                        </p>

                        {selectedInstanceId === inst.instanceId && (
                           <div className="absolute -bottom-6 -right-6 w-16 h-16 bg-indigo-500/5 rounded-full blur-2xl"></div>
                        )}
                      </div>
                    );
                 })
               )}
            </div>
         </div>

         <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            
            {/* Main Terminal/Connection Block */}
            <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-2xl shadow-slate-200/50 overflow-hidden relative">
               <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-emerald-500 to-indigo-500"></div>
               
               <div className="p-6 bg-slate-50/50 border-b border-slate-100 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <Settings2 className="w-3.5 h-3.5" /> Gerenciamento da Instância: <span className="text-slate-900">{selectedInstanceId || '—'}</span>
                  </span>
                  {selectedInstanceId ? (
                    <button
                      type="button"
                      onClick={handleResetWhatsmeowStore}
                      disabled={storeResetBusy || !selectedInstanceId}
                      className="shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 disabled:opacity-50 transition-all"
                      title="Corrige erro de FK no Postgres do WhatsMiau (whatsmeow_contacts)"
                    >
                      {storeResetBusy ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Database className="w-3.5 h-3.5" />
                      )}
                      Reset store Postgres
                    </button>
                  ) : null}
               </div>

               {status === 'connected' ? (
                 <div className="p-12 text-center flex flex-col items-center justify-center min-h-[500px]">
                    <div className="w-24 h-24 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-6 border-[6px] border-emerald-100 shadow-inner relative">
                       <div className="absolute inset-0 rounded-full animate-ping bg-emerald-400 opacity-20"></div>
                       <CheckCircle2 className="w-12 h-12 text-[#00A884]" />
                    </div>
                    <h2 className="text-2xl font-black text-slate-900 mb-2 tracking-tight">Sessão Estabelecida</h2>
                    <p className="text-slate-500 text-sm mb-8">Seu aparelho com <strong>{ownerJid && `+${ownerJid.split('@')[0]}`}</strong> está online e conectado ao servidor remoto.</p>
                    
                    <button 
                      onClick={handleDisconnect}
                      disabled={loading}
                      className="px-8 py-3.5 bg-rose-50 text-rose-600 rounded-2xl font-black text-[11px] uppercase tracking-widest transition-all hover:bg-rose-100 active:scale-95 disabled:opacity-50 flex items-center gap-2 hover:shadow-md"
                    >
                      {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
                      Desconectar Dispositivo
                    </button>
                 </div>
               ) : (
                 <div className="p-10 text-center flex flex-col items-center justify-center min-h-[500px]">
                    <div className="w-16 h-16 bg-slate-50 rounded-[1.5rem] flex items-center justify-center mx-auto mb-6 border border-slate-100 shadow-inner">
                       <QrCodeIcon className="w-8 h-8 text-slate-400" />
                    </div>
                    <h2 className="text-2xl font-black text-slate-900 mb-2 tracking-tight">Conecte seu Número</h2>
                    <p className="text-slate-500 text-sm mb-8 max-w-sm mx-auto leading-relaxed">Escaneie o QR Code abaixo com seu celular para iniciar a comunicação da instância <strong>{selectedInstanceId}</strong>.</p>

                    <div className="relative inline-block p-6 bg-white rounded-[3rem] border border-slate-100 shadow-2xl shadow-indigo-500/5">
                       <div className={`w-56 h-56 bg-white rounded-2xl flex items-center justify-center transition-all duration-300 ${loading ? 'blur-sm grayscale' : ''}`}>
                         {qrLoaded ? (
                           qrUrl ? (
                             <img 
                               key={`${selectedInstanceId}-${refreshKey}`}
                               src={qrUrl} 
                               alt="QR Code" 
                               className="w-full h-full p-2" 
                             />
                           ) : (
                             <div className="text-slate-300 flex flex-col items-center gap-2 text-center px-4">
                               <Camera className="w-10 h-10" />
                               <span className="text-[10px] font-black uppercase tracking-[0.2em]">
                                 {qrError ? 'ERRO AO GERAR QR' : 'GERANDO QR...'}
                               </span>
                               {qrError && (
                                 <span className="text-[10px] font-bold text-rose-500 break-words">{qrError}</span>
                               )}
                             </div>
                           )
                         ) : (
                           <div className="text-slate-300 flex flex-col items-center gap-2">
                             <Camera className="w-10 h-10" />
                             <span className="text-[10px] font-black uppercase tracking-[0.2em]">GERANDO QR...</span>
                           </div>
                         )}
                       </div>
                       
                       {loading && (
                         <div className="absolute inset-0 flex items-center justify-center">
                           <RefreshCw className="w-8 h-8 text-[#00A884] animate-spin" />
                         </div>
                       )}
                    </div>

                    <button 
                      onClick={handleRefresh}
                      disabled={loading}
                      className="mt-8 px-6 py-3 bg-slate-800 text-white rounded-2xl font-black text-[11px] uppercase tracking-widest transition-all hover:bg-slate-700 active:scale-95 disabled:opacity-50 flex items-center gap-2"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                      Gerar Novo QR Code
                    </button>
                 </div>
               )}
            </div>

            {/* Sync Settings Block */}
            <div className="flex flex-col gap-6">
               <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm p-10 pb-12 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full -mr-16 -mt-16 blur-3xl transition-all group-hover:bg-indigo-500/10"></div>
                  <div className="w-14 h-14 bg-indigo-50 rounded-2xl flex items-center justify-center mb-6 text-indigo-600 shadow-inner">
                     <Database className="w-7 h-7" />
                  </div>
                  <h3 className="text-2xl font-black text-slate-800 mb-3 tracking-tight">Sincronização Forçada</h3>
                  <p className="text-slate-500 text-sm mb-8 leading-relaxed font-medium">
                    Se você acabou de conectar ou sentiu falta de contatos e mensagens antigas na instância <strong>{selectedInstanceId}</strong>, clique abaixo para forçar o CRM a ler todas as conversas do seu aparelho.
                  </p>
                  
                  <button 
                    onClick={handleSync}
                    disabled={status === 'offline' || syncing}
                    className="w-full py-5 bg-indigo-600 text-white rounded-[2rem] font-black text-xs uppercase tracking-[0.15em] transition-all hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 disabled:bg-slate-200 disabled:text-slate-400 flex justify-center items-center gap-3 shadow-2xl shadow-indigo-600/30"
                  >
                    <Download className={`w-5 h-5 ${syncing ? 'animate-bounce' : ''}`} />
                    {syncing ? 'Sincronizando Banco de Dados...' : 'Sincronizar Mensagens e Contatos'}
                  </button>
                  
                  {status === 'offline' && <p className="text-center text-[10px] text-rose-500 mt-6 font-black uppercase tracking-widest flex items-center justify-center gap-2"><AlertCircle className="w-4 h-4" /> Conecte o aparelho para sincronizar</p>}
               </div>
               
               <div className="bg-gradient-to-br from-slate-800 to-slate-950 rounded-[2.5rem] p-10 text-white shadow-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/10 rounded-full -mr-24 -mt-24 blur-[80px]"></div>
                  <h3 className="text-xl font-black mb-3 tracking-tight">Status do Webhook</h3>
                  <p className="text-slate-400 text-sm mb-8 leading-relaxed font-medium">O Webhook é o responsável por injetar as mensagens ao vivo no Kanban em tempo real para cada instância.</p>
                  <div className="bg-black/30 backdrop-blur-sm rounded-3xl p-6 font-mono text-[10px] flex flex-col gap-4 border border-white/5">
                     <div className="flex border-b border-white/5 pb-3 justify-between items-center"><span className="text-slate-500 font-bold uppercase tracking-widest">Target URL</span> <span className="text-emerald-400 break-all">.../chat/webhook/whatsapp</span></div>
                     <div className="flex border-b border-white/5 pb-3 justify-between items-center"><span className="text-slate-500 font-bold uppercase tracking-widest">Selected Instance</span> <span className="text-indigo-400 font-bold">{selectedInstanceId}</span></div>
                     <div className="flex justify-between items-center"><span className="text-slate-500 font-bold uppercase tracking-widest">Events</span> <span className="text-yellow-400 font-bold">MESSAGES_UPSERT, CHATS_UPSERT</span></div>
                  </div>
               </div>
            </div>

         </div>
      </div>

      {/* Edit Instance Name Modal */}
      {isEditInstanceModalOpen && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-[24px] w-full max-w-sm p-6 shadow-2xl animate-in zoom-in-95 duration-200 relative">
            <button
              onClick={() => setIsEditInstanceModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
                <Pencil className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-black text-slate-800 tracking-tight">Editar Instância</h2>
            </div>

            <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">Nome da Instância</label>
            <div className="mb-6 p-1 bg-slate-50 rounded-2xl border border-slate-100 focus-within:border-indigo-500 transition-all">
              <input
                type="text"
                value={editInstanceName}
                onChange={(e) => setEditInstanceName(e.target.value)}
                placeholder="Ex: Suporte Financeiro"
                className="w-full bg-transparent p-4 text-slate-800 font-bold outline-none"
                autoFocus
              />
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setIsEditInstanceModalOpen(false)}
                className="flex-1 py-3.5 bg-slate-100 text-slate-600 rounded-2xl text-[11px] font-black uppercase tracking-widest hover:bg-slate-200 transition-all active:scale-95"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveInstanceName}
                disabled={savingInstanceName || !editInstanceName.trim()}
                className="flex-[2] py-3.5 bg-indigo-600 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest hover:bg-indigo-700 shadow-xl shadow-indigo-600/20 transition-all active:scale-95 disabled:opacity-50 disabled:shadow-none flex items-center justify-center gap-2"
              >
                {savingInstanceName ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Instance Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in transition-all">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md p-10 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
             <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mb-6 text-indigo-600 shadow-inner">
                <Plus className="w-8 h-8" />
             </div>
             <h2 className="text-3xl font-black text-slate-800 mb-2 tracking-tight">Nova Instância</h2>
             <p className="text-slate-500 text-sm mb-8 font-medium">Selecione uma equipe/departamento abaixo. O sistema irá gerar um número sequencial automaticamente.</p>
             
             <form onSubmit={handleCreateInstance}>
                <div className="mb-4 p-1 bg-slate-50 rounded-2xl border border-slate-100 focus-within:border-indigo-500 transition-all">
                   <select
                     value={selectedTeamId}
                     onChange={(e) => setSelectedTeamId(e.target.value)}
                     className="w-full bg-transparent p-5 text-slate-800 font-bold outline-none appearance-none"
                   >
                     <option value="">Selecione uma Equipe/Departamento</option>
                     {teams.map(t => (
                       <option key={t.id} value={t.id}>{t.name}</option>
                     ))}
                   </select>
                </div>

                <div className="mb-4 p-1 bg-slate-50 rounded-2xl border border-slate-100 focus-within:border-indigo-500 transition-all">
                   <input
                     type="text"
                     placeholder="Nome da Instância (Opcional)"
                     value={newInstanceName}
                     onChange={(e) => setNewInstanceName(e.target.value)}
                     className="w-full bg-transparent p-5 text-slate-800 font-bold outline-none"
                   />
                </div>

                <div className="mb-8 p-1 bg-slate-50 rounded-2xl border border-slate-100 focus-within:border-emerald-500 transition-all">
                  <input
                    type="text"
                    placeholder="API Key do WhatsMiau (obrigatória)"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    className="w-full bg-transparent p-5 text-slate-800 font-bold outline-none"
                  />
                </div>
                
                <div className="flex gap-4">
                   <button 
                     type="button"
                     onClick={() => setIsModalOpen(false)}
                     className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl text-[11px] font-black uppercase tracking-widest hover:bg-slate-200 transition-all active:scale-95"
                   >
                     Cancelar
                   </button>
                   <button 
                     type="submit"
                     disabled={loading || !selectedTeamId}
                     className="flex-[2] py-4 bg-indigo-600 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest hover:bg-indigo-700 shadow-xl shadow-indigo-600/20 transition-all active:scale-95 disabled:opacity-50 disabled:shadow-none"
                   >
                     {loading ? <RefreshCw className="w-4 h-4 animate-spin mx-auto" /> : 'Criar Instância'}
                   </button>
                </div>
             </form>
          </div>
        </div>
      )}
    </div>
  );
};
