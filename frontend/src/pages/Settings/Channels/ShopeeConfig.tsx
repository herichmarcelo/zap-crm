import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ShoppingBag,
  Loader2,
  Info,
  Check,
  Store,
  KeyRound,
  Link2,
  ShieldCheck,
} from 'lucide-react';
import { API_URL, authHeaders } from '../../../config';

type ShopeeConfigProps = {
  onBack: () => void;
};

type ShopeeConfigPayload = {
  credentialsConfigured: boolean;
  partnerId: number | null;
  partnerKeyConfigured: boolean;
  store: null | {
    shopId: string;
    shopName: string | null;
    status: string;
    tokenExpiresAt: string | null;
    tokenStatus: 'valid' | 'expiring' | 'expired' | 'unknown';
  };
};

function tokenStatusLabel(s: ShopeeConfigPayload['store']): string {
  if (!s) return '';
  switch (s.tokenStatus) {
    case 'valid':
      return 'Token ativo';
    case 'expiring':
      return 'Token expira em breve — considere reconectar';
    case 'expired':
      return 'Token expirado — reconecte a loja';
    default:
      return 'Status do token: verifique na Shopee Open Platform';
  }
}

/**
 * Configuração Shopee Open Platform — design instrucional + OAuth API v2.
 */
export function ShopeeConfig({ onBack }: ShopeeConfigProps) {
  const [partnerIdInput, setPartnerIdInput] = useState('');
  const [partnerKeyInput, setPartnerKeyInput] = useState('');
  const [config, setConfig] = useState<ShopeeConfigPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingCreds, setSavingCreds] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/shopee/config`, { headers: authHeaders(false) });
      if (!res.ok) throw new Error('Não foi possível carregar a configuração Shopee.');
      const data = (await res.json()) as ShopeeConfigPayload;
      setConfig(data);
      if (data.partnerId != null) {
        setPartnerIdInput(String(data.partnerId));
      }
      if (!data.partnerKeyConfigured) {
        setPartnerKeyInput('');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const handleSaveCredentials = async () => {
    const pid = Number(String(partnerIdInput).replace(/\D/g, ''));
    if (!Number.isFinite(pid) || pid <= 0) {
      setError('Informe um Partner ID numérico válido.');
      return;
    }
    if (!partnerKeyInput.trim() && !config?.partnerKeyConfigured) {
      setError('Informe a Partner Key (ou configure SHOPEE_PARTNER_KEY no servidor).');
      return;
    }
    setSavingCreds(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/shopee/credentials`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ partnerId: pid, partnerKey: partnerKeyInput.trim() }),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => '');
        throw new Error(t || 'Falha ao salvar credenciais');
      }
      setPartnerKeyInput('');
      await loadConfig();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar');
    } finally {
      setSavingCreds(false);
    }
  };

  const handleConnectShopee = async () => {
    setConnecting(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/shopee/auth`, { headers: authHeaders(false) });
      if (!res.ok) {
        const t = await res.text().catch(() => '');
        throw new Error(t || 'Não foi possível obter o link de autorização');
      }
      const data = (await res.json()) as { url?: string };
      if (!data.url) throw new Error('Resposta inválida do servidor');
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao conectar');
    } finally {
      setConnecting(false);
    }
  };

  const credOk = config?.credentialsConfigured === true;
  const storeOk = config?.store != null;
  const tokenOk =
    storeOk &&
    (config!.store!.tokenStatus === 'valid' || config!.store!.tokenStatus === 'expiring');

  const steps = [
    {
      id: 'creds',
      title: 'Credenciais de desenvolvedor salvas',
      description: 'Partner ID e Partner Key cadastrados (painel ou .env).',
      done: credOk,
    },
    {
      id: 'oauth',
      title: 'Autorização OAuth na Shopee',
      description: 'Você abriu o link oficial e autorizou o app na sua loja.',
      done: storeOk,
    },
    {
      id: 'token',
      title: 'Tokens de acesso ativos',
      description: 'Access token recebido e armazenado com segurança no CRM.',
      done: tokenOk,
    },
  ];

  const displayName =
    config?.store?.shopName?.trim() ||
    (config?.store?.shopId ? `Loja ${config.store.shopId}` : '');

  return (
    <div className="h-full min-h-0 overflow-auto bg-[#F8FAFC] animate-in fade-in duration-300">
      <div className="max-w-[880px] mx-auto px-6 py-10 pb-16">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-sm font-bold mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </button>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-8 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center gap-6">
            <div className="w-20 h-20 rounded-2xl border border-slate-100 bg-white flex items-center justify-center p-2 shrink-0 shadow-sm">
              <img src="/shopee.webp" alt="Shopee" className="w-full h-full object-contain" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">Shopee Open Platform</h1>
              <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
                Conecte sua loja para sincronizar pedidos, status de logística e faturamento em tempo real
                diretamente no seu Funil de Vendas (API v2, assinatura HMAC-SHA256 no servidor).
              </p>
            </div>
          </div>

          <div className="p-8 space-y-8">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
                {error}
              </div>
            )}

            {/* Instruções — padrão Telegram */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6">
              <div className="flex items-center gap-2 mb-4">
                <Info className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden />
                <h2 className="text-base font-bold text-slate-800">Como configurar</h2>
              </div>
              <ol className="list-decimal list-inside space-y-2 text-sm text-slate-700 leading-relaxed pl-1">
                <li>
                  Crie o aplicativo no{' '}
                  <a
                    href="https://open.shopee.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-indigo-600 hover:underline"
                  >
                    Shopee Open Platform
                  </a>{' '}
                  e defina a <strong>Redirect URL</strong> apontando para o callback do backend (ex.:{' '}
                  <code className="text-xs bg-white px-1.5 py-0.5 rounded border border-slate-200">
                    {typeof window !== 'undefined' ? window.location.origin.replace(':5173', ':3000') : ''}
                    /shopee/callback
                  </code>
                  ), igual ao valor de <code className="text-xs">SHOPEE_REDIRECT_URL</code> no servidor.
                </li>
                <li>Salve o Partner ID e a Partner Key abaixo (ou use variáveis de ambiente no deploy).</li>
                <li>Use &quot;Conectar minha loja Shopee&quot; para abrir a autorização oficial e concluir o OAuth.</li>
              </ol>
            </div>

            {/* 1 — Credenciais */}
            <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/80 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-slate-500" />
                <h2 className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  Configuração de desenvolvedor
                </h2>
              </div>
              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1.5">Partner ID</label>
                  <input
                    type="password"
                    autoComplete="off"
                    inputMode="numeric"
                    placeholder="Ex: 1234567"
                    value={partnerIdInput}
                    onChange={(e) => setPartnerIdInput(e.target.value.replace(/[^\d]/g, ''))}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300/80 font-mono text-sm"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">Numérico — oculto por segurança.</p>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1.5">Partner Key</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    placeholder={config?.partnerKeyConfigured ? '•••••••• (deixe em branco para manter via servidor)' : 'Chave do painel Shopee'}
                    value={partnerKeyInput}
                    onChange={(e) => setPartnerKeyInput(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300/80 font-mono text-sm"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">Alfanumérica — não é exibida após salvar.</p>
                </div>
                <button
                  type="button"
                  disabled={savingCreds || loading}
                  onClick={() => void handleSaveCredentials()}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-slate-600 hover:bg-slate-700 disabled:opacity-50 text-white text-sm font-bold transition-colors shadow-sm"
                >
                  {savingCreds ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Salvando…
                    </span>
                  ) : (
                    'Salvar credenciais'
                  )}
                </button>
              </div>
            </section>

            {/* 2 — Conexão OAuth */}
            <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/80 flex items-center gap-2">
                <Store className="w-4 h-4 text-emerald-600" />
                <h2 className="text-xs font-bold text-slate-600 uppercase tracking-wider">Conexão da loja</h2>
              </div>
              <div className="p-6">
                {loading ? (
                  <div className="flex items-center justify-center gap-2 text-slate-500 py-8">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Carregando…
                  </div>
                ) : storeOk && config?.store ? (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-5 py-5 space-y-2">
                    <p className="text-base font-bold text-emerald-900 flex flex-wrap items-center gap-2">
                      <span aria-hidden>✅</span>
                      <span>
                        Loja{' '}
                        <span className="font-black">{displayName || 'Shopee'}</span> conectada com sucesso
                      </span>
                    </p>
                    <p className="text-sm text-emerald-800/90 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      {tokenStatusLabel(config.store)}
                    </p>
                    {config.store.tokenExpiresAt && (
                      <p className="text-xs text-emerald-700/80 font-mono">
                        Expira em: {new Date(config.store.tokenExpiresAt).toLocaleString('pt-BR')}
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={connecting || !credOk}
                      onClick={() => void handleConnectShopee()}
                      className="mt-4 w-full py-3 rounded-xl border-2 border-emerald-300 text-emerald-800 font-bold text-sm hover:bg-emerald-100/50 transition-colors disabled:opacity-50"
                    >
                      {connecting ? 'Abrindo…' : 'Reconectar ou adicionar outra autorização'}
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                      Ao clicar, abrimos em uma nova aba a URL oficial{' '}
                      <code className="text-xs bg-slate-100 px-1 rounded">/api/v2/shop/auth_partner</code> com
                      assinatura gerada no servidor.
                    </p>
                    <button
                      type="button"
                      disabled={connecting || !credOk}
                      onClick={() => void handleConnectShopee()}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl py-4 w-full flex items-center justify-center gap-3 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
                    >
                      {connecting ? (
                        <Loader2 className="w-6 h-6 animate-spin" />
                      ) : (
                        <Link2 className="w-6 h-6" />
                      )}
                      Conectar minha loja Shopee
                    </button>
                    {!credOk && (
                      <p className="text-xs text-amber-700 mt-3 font-medium">
                        Salve o Partner ID e a Partner Key acima (ou configure o .env no servidor) antes de
                        conectar.
                      </p>
                    )}
                  </>
                )}
              </div>
            </section>

            {/* Guia dinâmico */}
            <section>
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">
                Progresso da integração
              </h2>
              <ul className="space-y-3">
                {steps.map((step) => (
                  <li
                    key={step.id}
                    className={`flex gap-3 rounded-xl border px-4 py-3 transition-colors ${
                      step.done
                        ? 'border-emerald-200 bg-emerald-50/60'
                        : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white text-xs font-bold ${
                        step.done ? 'bg-emerald-600' : 'bg-slate-300'
                      }`}
                    >
                      {step.done ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : ''}
                    </span>
                    <div>
                      <p className={`text-sm font-bold ${step.done ? 'text-emerald-900' : 'text-slate-700'}`}>
                        {step.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{step.description}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <div className="flex items-start gap-3 text-xs text-slate-400 border-t border-slate-100 pt-6">
              <ShoppingBag className="w-4 h-4 shrink-0 mt-0.5" />
              <p>
                Motor de assinatura no backend (Node.js): HMAC-SHA256 sobre{' '}
                <code className="text-[10px] bg-slate-100 px-1 rounded">partner_id + path + timestamp</code> para
                auth; com token de loja, acrescenta <code className="text-[10px] bg-slate-100 px-1 rounded">access_token + shop_id</code>.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
