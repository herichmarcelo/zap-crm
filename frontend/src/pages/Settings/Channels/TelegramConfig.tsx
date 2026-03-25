import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Info, Loader2, Send, Inbox, Workflow } from 'lucide-react';
import { API_URL, authHeaders } from '../../../config';

type TelegramConfigProps = {
  onBack: () => void;
  /** Após salvar com sucesso */
  onSaved: () => void;
};

type TestOkPayload = {
  ok?: boolean;
  username?: string | null;
  firstName?: string | null;
};

export function TelegramConfig({ onBack, onSaved }: TelegramConfigProps) {
  const [logoSrc, setLogoSrc] = useState('/telegram.webp');
  const [token, setToken] = useState('');
  const [integrationEnabled, setIntegrationEnabled] = useState(false);
  const [savingToggle, setSavingToggle] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Mensagem de sucesso do teste (getMe) — ex.: @MeuBot */
  const [testSuccessLine, setTestSuccessLine] = useState<string | null>(null);
  const [loadingSettings, setLoadingSettings] = useState(true);

  const loadSettings = useCallback(async () => {
    setLoadingSettings(true);
    try {
      const res = await fetch(`${API_URL}/chat/crm-settings`, { headers: authHeaders(false) });
      if (res.ok) {
        const data = (await res.json()) as { telegramIntegrationEnabled?: boolean };
        setIntegrationEnabled(data.telegramIntegrationEnabled === true);
      }
    } catch {
      // ignore
    } finally {
      setLoadingSettings(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const persistToggle = async (next: boolean) => {
    const prev = integrationEnabled;
    setIntegrationEnabled(next);
    setSavingToggle(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/chat/crm-settings`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ telegramIntegrationEnabled: next }),
      });
      if (!res.ok) throw new Error('Não foi possível atualizar o status da integração.');
    } catch (e) {
      setIntegrationEnabled(prev);
      setError(e instanceof Error ? e.message : 'Erro ao salvar');
    } finally {
      setSavingToggle(false);
    }
  };

  const handleTest = async () => {
    setError(null);
    setTestSuccessLine(null);
    setTesting(true);
    try {
      const res = await fetch(`${API_URL}/chat/channels/telegram/test`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ token: token.trim() }),
      });
      const raw = await res.text().catch(() => '');
      if (!res.ok) {
        let msg = raw || 'Falha ao testar o token';
        try {
          const errJson = JSON.parse(raw) as { message?: string | string[] };
          if (typeof errJson.message === 'string') msg = errJson.message;
          else if (Array.isArray(errJson.message)) msg = errJson.message.join(', ');
        } catch {
          /* keep msg */
        }
        throw new Error(msg);
      }
      const data = JSON.parse(raw) as TestOkPayload;
      const line =
        data.username != null && String(data.username).trim()
          ? `✅ Conexão estabelecida com ${String(data.username).trim()}`
          : data.firstName
            ? `✅ Conexão estabelecida com ${String(data.firstName)}`
            : '✅ Conexão estabelecida com o bot';
      setTestSuccessLine(line);
    } catch (e) {
      setTestSuccessLine(null);
      setError(e instanceof Error ? e.message : 'Erro ao testar');
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/chat/channels/telegram`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          token: token.trim(),
          name: 'Telegram',
        }),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => '');
        throw new Error(t || 'Falha ao salvar');
      }
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  };

  const statusBar =
    error != null ? (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
        {error}
      </div>
    ) : testSuccessLine != null ? (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
        {testSuccessLine}
      </div>
    ) : (
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
        <span className="font-medium">ℹ️ Insira o token do bot para ativar a integração</span>
      </div>
    );

  return (
    <div className="max-w-4xl mx-auto py-8 px-6 animate-in fade-in duration-500">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar
      </button>

      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
        <div className="flex items-start gap-4 min-w-0">
          <img
            src={logoSrc}
            alt=""
            width={40}
            height={40}
            className="w-10 h-10 object-contain shrink-0"
            onError={() => setLogoSrc('/telegram.svg')}
          />
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Telegram Bot</h1>
            <p className="text-sm text-slate-500 mt-1 font-medium">
              Envie e receba mensagens via Bot API oficial
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 sm:pt-1 shrink-0 self-end sm:self-start">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">
            Integração
          </span>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={integrationEnabled}
              disabled={savingToggle || loadingSettings}
              onChange={(e) => void persistToggle(e.target.checked)}
            />
            <span className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-emerald-400/50 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600" />
          </label>
          {savingToggle && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
        </div>
      </div>

      {/* Como configurar */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 mb-8">
        <div className="flex items-center gap-2 mb-4">
          <Info className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden />
          <h2 className="text-base font-bold text-slate-800">Como configurar</h2>
        </div>
        <ol className="list-decimal list-inside space-y-2 text-sm text-slate-700 leading-relaxed pl-1">
          <li>
            Abra o Telegram e converse com o{' '}
            <a
              href="https://t.me/BotFather"
              target="_blank"
              rel="noreferrer"
              className="text-emerald-700 font-semibold hover:underline"
            >
              @BotFather
            </a>
            .
          </li>
          <li>
            Envie <code className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-900 font-mono text-xs">/newbot</code> e siga as instruções para criar seu bot.
          </li>
          <li>O BotFather enviará um token de API — copie e cole no campo abaixo.</li>
          <li>Teste a conexão e salve.</li>
          <li>Para receber mensagens, o usuário precisa iniciar uma conversa com seu bot no Telegram.</li>
        </ol>
      </div>

      {/* Token */}
      <div className="mb-8">
        <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Token do bot</h2>
        <label className="block text-sm font-bold text-slate-800 mb-2">Token de API</label>
        <input
          type="password"
          autoComplete="off"
          value={token}
          onChange={(e) => {
            setToken(e.target.value);
            setTestSuccessLine(null);
            setError(null);
          }}
          placeholder="123456789:AAHeXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
          className="w-full h-12 rounded-lg border border-slate-300 px-4 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600 bg-white"
        />
        <div className="mt-3">
          <button
            type="button"
            disabled={testing || !token.trim()}
            onClick={() => void handleTest()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-semibold text-sm hover:bg-slate-50 active:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {testing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Testando…
              </>
            ) : (
              'Testar conexão'
            )}
          </button>
        </div>
      </div>

      {/* O que você pode fazer */}
      <div className="mb-8">
        <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">
          O que você pode fazer
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <Send className="w-8 h-8 text-emerald-600 mb-3" />
            <h3 className="font-bold text-slate-900 text-sm mb-1">Enviar mensagens</h3>
            <p className="text-xs text-slate-600 leading-relaxed">Via campanhas e fluxos.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <Inbox className="w-8 h-8 text-emerald-600 mb-3" />
            <h3 className="font-bold text-slate-900 text-sm mb-1">Receber mensagens</h3>
            <p className="text-xs text-slate-600 leading-relaxed">Inbox unificado (nossa tela de Atendimentos).</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <Workflow className="w-8 h-8 text-emerald-600 mb-3" />
            <h3 className="font-bold text-slate-900 text-sm mb-1">Flow Builder</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Automações com bloco Telegram (nosso React Flow).
            </p>
          </div>
        </div>
      </div>

      {/* Status + Salvar */}
      <div className="space-y-4">
        {statusBar}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={saving || !token.trim()}
            onClick={() => void handleSave()}
            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-lg px-8 py-3 transition-all shadow-md"
          >
            {saving ? 'Salvando…' : 'Salvar integração'}
          </button>
        </div>
      </div>
    </div>
  );
}
