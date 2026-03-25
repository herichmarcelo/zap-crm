import { useEffect, useMemo, useState } from 'react';
import { Star, HelpCircle, Plug, Shield } from 'lucide-react';
import { API_URL } from '../config';

type CsatConfig = {
  enabled: boolean;
  message: string;
  enabledInstanceIds: string[];
};

type CrmProtocolSettings = {
  protocolGateEnabled: boolean;
  protocolWelcomeMessageEnabled: boolean;
};

export const Csat = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [instances, setInstances] = useState<any[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [message, setMessage] = useState('');
  const [enabledInstanceIds, setEnabledInstanceIds] = useState<string[]>([]);
  const [protocolGateEnabled, setProtocolGateEnabled] = useState(false);
  const [protocolWelcomeMessageEnabled, setProtocolWelcomeMessageEnabled] = useState(true);

  const defaultMessage =
    'Obrigado pelo seu contato! 😊\n\nPoderia avaliar nosso atendimento de 1 a 5?\n\n⭐ 1 - Muito ruim\n⭐⭐ 2 - Ruim\n⭐⭐⭐ 3 - Regular\n⭐⭐⭐⭐ 4 - Bom\n⭐⭐⭐⭐⭐ 5 - Excelente\n\nResponda apenas com o número.';

  const load = async () => {
    setLoading(true);
    try {
      const [cfgRes, instRes, crmRes] = await Promise.all([
        fetch(`${API_URL}/chat/csat`),
        fetch(`${API_URL}/chat/instances`),
        fetch(`${API_URL}/chat/crm-settings`),
      ]);
      const cfg = (await cfgRes.json().catch(() => ({}))) as Partial<CsatConfig>;
      const inst = (await instRes.json().catch(() => [])) as any[];
      const crm = (await crmRes.json().catch(() => ({}))) as Partial<CrmProtocolSettings>;
      setEnabled(Boolean(cfg.enabled ?? true));
      setMessage(String(cfg.message || defaultMessage));
      setEnabledInstanceIds(Array.isArray(cfg.enabledInstanceIds) ? cfg.enabledInstanceIds : []);
      setInstances(Array.isArray(inst) ? inst : []);
      setProtocolGateEnabled(Boolean(crm.protocolGateEnabled));
      setProtocolWelcomeMessageEnabled(crm.protocolWelcomeMessageEnabled !== false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const preview = useMemo(() => message || defaultMessage, [message]);

  const toggleInstance = (instanceId: string) => {
    setEnabledInstanceIds((prev) =>
      prev.includes(instanceId) ? prev.filter((id) => id !== instanceId) : [...prev, instanceId],
    );
  };

  const save = async () => {
    setSaving(true);
    try {
      await Promise.all([
        fetch(`${API_URL}/chat/csat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            enabled,
            message,
            enabledInstanceIds,
          }),
        }),
        fetch(`${API_URL}/chat/crm-settings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            protocolGateEnabled,
            protocolWelcomeMessageEnabled,
          }),
        }),
      ]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[980px] mx-auto p-6">
      <h1 className="text-[36px] font-semibold text-slate-900">Pesquisa de Satisfação [CSAT]</h1>
      <p className="text-slate-500 mt-1 flex items-center gap-2">
        Configure a mensagem enviada ao cliente ao finalizar um atendimento no chat.
        <HelpCircle className="w-4 h-4" />
      </p>

      <div className="mt-6 bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex items-center gap-2 font-semibold text-slate-800">
          <Shield className="w-4 h-4 text-violet-600" /> Middleware de protocolo
        </div>
        <p className="text-sm text-slate-500 mt-2">
          Controle de fila para novas conversas: cada atendimento recebe um número único (ex.: PROT-20260322-A1B2).
          A mensagem de boas-vindas com o protocolo é opcional.
        </p>

        <div className="mt-5 flex items-center justify-between gap-4">
          <div>
            <span className="text-[15px] text-slate-700 font-medium">
              Obrigatório gerar protocolo para novas conversas (Porta de Boteco)
            </span>
            <p className="text-xs text-slate-500 mt-1 max-w-xl">
              Quando ativo, o atendimento só aparece na aba &quot;Atribuídas&quot; após o consultor clicar em
              &quot;Aceitar atendimento&quot; na conversa (fila em &quot;Conversas&quot;).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setProtocolGateEnabled((v) => !v)}
            className={`w-11 h-6 rounded-full p-0.5 transition shrink-0 ${
              protocolGateEnabled ? 'bg-violet-500' : 'bg-slate-300'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition ${
                protocolGateEnabled ? 'translate-x-5' : ''
              }`}
            />
          </button>
        </div>

        <div className="mt-5 flex items-center justify-between gap-4">
          <span className="text-[15px] text-slate-700">Enviar mensagem automática de boas-vindas com o protocolo</span>
          <button
            type="button"
            onClick={() => setProtocolWelcomeMessageEnabled((v) => !v)}
            className={`w-11 h-6 rounded-full p-0.5 transition shrink-0 ${
              protocolWelcomeMessageEnabled ? 'bg-emerald-500' : 'bg-slate-300'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition ${
                protocolWelcomeMessageEnabled ? 'translate-x-5' : ''
              }`}
            />
          </button>
        </div>
        <p className="text-xs text-slate-500 mt-2">
          Texto padrão: &quot;Olá! Seu atendimento foi iniciado sob o protocolo [número]. Em breve um consultor falará com
          você.&quot;
        </p>
      </div>

      <div className="mt-6 bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex items-center gap-2 font-semibold text-slate-800">
          <Star className="w-4 h-4 text-amber-500" /> Mensagem CSAT
        </div>
        <p className="text-sm text-slate-500 mt-2">
          Esta mensagem será enviada automaticamente quando você clicar em &quot;Finalizar&quot; na conversa.
        </p>

        <div className="mt-5 flex items-center justify-between">
          <span className="text-[15px] text-slate-700">Enviar pesquisa ao finalizar</span>
          <button
            type="button"
            onClick={() => setEnabled((v) => !v)}
            className={`w-11 h-6 rounded-full p-0.5 transition ${enabled ? 'bg-emerald-500' : 'bg-slate-300'}`}
          >
            <span className={`block w-5 h-5 rounded-full bg-white transition ${enabled ? 'translate-x-5' : ''}`} />
          </button>
        </div>

        <div className="mt-5">
          <label className="text-sm font-medium text-slate-700">Mensagem de avaliação</label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="mt-2 w-full min-h-[220px] border border-slate-200 rounded-xl p-3 text-sm"
            placeholder={defaultMessage}
          />
          <p className="text-xs text-slate-500 mt-2">
            O cliente deve responder com um número de 1 a 5 para registrar a avaliação.
          </p>
        </div>

        <div className="mt-6">
          <div className="flex items-center gap-2 font-medium text-slate-700">
            <Plug className="w-4 h-4" /> Instâncias habilitadas
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Selecione em quais instâncias a pesquisa CSAT será enviada. Se nenhuma for selecionada, será enviada em todas.
          </p>

          <div className="mt-3 space-y-2">
            {instances.length === 0 && (
              <p className="text-slate-500 italic">Nenhuma instância cadastrada.</p>
            )}
            {instances.map((inst) => {
              const id = String(inst.instanceId || inst.id || inst.instanceName || '');
              const label = String(inst.instanceName || inst.name || id);
              const checked = enabledInstanceIds.includes(id);
              return (
                <label key={id} className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleInstance(id)}
                  />
                  {label}
                </label>
              );
            })}
          </div>
        </div>

        <div className="mt-6">
          <button
            onClick={save}
            disabled={saving || loading}
            className="h-10 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold disabled:opacity-50"
          >
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </div>

      <div className="mt-6 bg-white border border-slate-200 rounded-2xl p-6">
        <h3 className="font-semibold text-slate-800 mb-3">Pré-visualização</h3>
        <pre className="whitespace-pre-wrap bg-slate-50 rounded-xl p-4 text-slate-700 text-sm">{preview}</pre>
      </div>
    </div>
  );
};

