import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { API_URL } from '../config';

export type AudienceMode = 'all' | 'contacts' | 'paste';

export type CampaignAudienceApply = {
  mode: AudienceMode;
  count: number;
  contactIds?: number[];
  pasteRaw?: string;
};

type ContactRow = {
  id: number;
  name: string;
  phone: string;
  profilePicUrl?: string | null;
  pushName?: string | null;
  email?: string | null;
  instagram?: string | null;
};

type Step = 'choice' | 'contacts' | 'paste';

type Props = {
  open: boolean;
  onClose: () => void;
  onApply: (payload: CampaignAudienceApply) => void;
};

const PAGE_SIZE = 8;

function formatBRPhone(phone: string) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('55')) {
    const rest = digits.slice(2);
    if (rest.length >= 10) {
      const dd = rest.slice(0, 2);
      const local = rest.slice(2);
      const last4 = local.slice(-4);
      const mid = local.slice(0, -4);
      if (!mid || !last4) return phone;
      return `(${dd}) ${mid}-${last4}`;
    }
  }
  if (digits.length >= 10) {
    const dd = digits.slice(0, 2);
    const local = digits.slice(2);
    const last4 = local.slice(-4);
    const mid = local.slice(0, -4);
    return `(${dd}) ${mid}-${last4}`;
  }
  return phone || '—';
}

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Extrai possíveis telefones (10–15 dígitos) do texto colado */
export function parsePhoneNumbersFromPaste(raw: string): string[] {
  const matches = raw.match(/\d{10,15}/g) || [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of matches) {
    if (!seen.has(m)) {
      seen.add(m);
      out.push(m);
    }
  }
  return out;
}

export function CampaignAudienceModal({ open, onClose, onApply }: Props) {
  const [step, setStep] = useState<Step>('choice');
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [pasteText, setPasteText] = useState('');
  const [sendingAll, setSendingAll] = useState(false);

  const reset = useCallback(() => {
    setStep('choice');
    setSearch('');
    setPage(0);
    setSelectedIds(new Set());
    setPasteText('');
  }, []);

  useEffect(() => {
    if (open) reset();
  }, [open, reset]);

  const loadContacts = useCallback(async () => {
    try {
      setLoadingContacts(true);
      const res = await fetch(`${API_URL}/chat/contacts`);
      const data = await res.json();
      setContacts(Array.isArray(data) ? data : []);
    } catch {
      setContacts([]);
    } finally {
      setLoadingContacts(false);
    }
  }, []);

  useEffect(() => {
    if (!open || step !== 'contacts') return;
    loadContacts();
  }, [open, step, loadContacts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter((c) => {
      const name = (c.name || c.pushName || '').toLowerCase();
      const phone = String(c.phone || '').toLowerCase();
      const email = (c.email || '').toLowerCase();
      const ig = (c.instagram || '').toLowerCase();
      return (
        name.includes(q) ||
        phone.includes(q.replace(/\D/g, '')) ||
        email.includes(q) ||
        ig.includes(q)
      );
    });
  }, [contacts, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  useEffect(() => {
    setPage((p) => Math.min(p, Math.max(0, totalPages - 1)));
  }, [totalPages]);

  const safePage = Math.min(page, totalPages - 1);
  const pageSlice = useMemo(() => {
    const start = safePage * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const fromIdx = filtered.length === 0 ? 0 : safePage * PAGE_SIZE + 1;
  const toIdx = Math.min(filtered.length, (safePage + 1) * PAGE_SIZE);

  const toggleId = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllOnPage = () => {
    const ids = pageSlice.map((c) => c.id);
    const allOn = ids.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOn) ids.forEach((id) => next.delete(id));
      else ids.forEach((id) => next.add(id));
      return next;
    });
  };

  const handleSendAll = async () => {
    try {
      setSendingAll(true);
      const res = await fetch(`${API_URL}/chat/contacts`);
      const data = await res.json();
      const list: ContactRow[] = Array.isArray(data) ? data : [];
      const ids = list.map((c) => c.id);
      onApply({
        mode: 'all',
        count: list.length,
        contactIds: ids,
      });
      onClose();
    } catch {
      onApply({ mode: 'all', count: 0, contactIds: [] });
      onClose();
    } finally {
      setSendingAll(false);
    }
  };

  const pasteNumbers = useMemo(() => parsePhoneNumbersFromPaste(pasteText), [pasteText]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40">
      <div
        className={`bg-white rounded-2xl shadow-xl w-full flex flex-col max-h-[min(90vh,720px)] ${
          step === 'choice' ? 'max-w-3xl' : 'max-w-4xl'
        }`}
      >
        <header className="flex items-start justify-between gap-4 px-6 pt-5 pb-2 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Público</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Defina qual será o público impactado
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-500 hover:bg-slate-100 transition-colors"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-auto px-6 py-4">
          {step === 'choice' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setStep('contacts')}
                  className="text-left rounded-xl border-2 border-slate-200 p-4 hover:border-emerald-300 hover:bg-emerald-50/40 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-200"
                >
                  <IllustrationFilter className="w-full h-36 mb-3" />
                  <h3 className="font-semibold text-slate-800">Filtro por contato</h3>
                  <p className="text-sm text-slate-500 mt-1 leading-relaxed">
                    Utilize sua base de contatos no NeoZap CRM para disparar esta campanha
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setStep('paste')}
                  className="text-left rounded-xl border-2 border-slate-200 p-4 hover:border-emerald-300 hover:bg-emerald-50/40 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-200"
                >
                  <IllustrationList className="w-full h-36 mb-3" />
                  <h3 className="font-semibold text-slate-800">Lista de números</h3>
                  <p className="text-sm text-slate-500 mt-1 leading-relaxed">
                    Utilize uma lista de números para disparar esta campanha
                  </p>
                </button>
              </div>
            </div>
          )}

          {step === 'contacts' && (
            <div className="space-y-4">
              <div className="relative">
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Pesquisar"
                  className="w-full h-11 pl-3 pr-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-400 bg-white"
                />
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 text-left border-b border-slate-200">
                        <th className="w-10 px-3 py-2.5">
                          <input
                            type="checkbox"
                            className="rounded border-slate-300"
                            checked={
                              pageSlice.length > 0 &&
                              pageSlice.every((c) => selectedIds.has(c.id))
                            }
                            onChange={toggleAllOnPage}
                          />
                        </th>
                        <th className="px-3 py-2.5 font-medium">Nome</th>
                        <th className="px-3 py-2.5 font-medium whitespace-nowrap">Telefone</th>
                        <th className="px-3 py-2.5 font-medium hidden md:table-cell">Instagram</th>
                        <th className="px-3 py-2.5 font-medium hidden lg:table-cell">E-mail</th>
                        <th className="px-3 py-2.5 font-medium hidden lg:table-cell">Etiquetas</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loadingContacts ? (
                        <tr>
                          <td colSpan={6} className="px-3 py-8 text-center text-slate-500">
                            Carregando contatos…
                          </td>
                        </tr>
                      ) : pageSlice.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-3 py-8 text-center text-slate-500">
                            Nenhum contato encontrado.
                          </td>
                        </tr>
                      ) : (
                        pageSlice.map((c) => {
                          const displayName = c.name || c.pushName || '—';
                          return (
                            <tr
                              key={c.id}
                              className="border-b border-slate-100 last:border-0 hover:bg-slate-50/80"
                            >
                              <td className="px-3 py-2 align-middle">
                                <input
                                  type="checkbox"
                                  className="rounded border-slate-300"
                                  checked={selectedIds.has(c.id)}
                                  onChange={() => toggleId(c.id)}
                                />
                              </td>
                              <td className="px-3 py-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  {c.profilePicUrl ? (
                                    <img
                                      src={c.profilePicUrl}
                                      alt=""
                                      className="w-8 h-8 rounded-full object-cover shrink-0 bg-slate-200"
                                    />
                                  ) : (
                                    <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold flex items-center justify-center shrink-0">
                                      {initialsFromName(displayName)}
                                    </div>
                                  )}
                                  <span className="font-medium text-slate-800 truncate">
                                    {displayName}
                                  </span>
                                </div>
                              </td>
                              <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                                {formatBRPhone(c.phone)}
                              </td>
                              <td className="px-3 py-2 text-slate-500 hidden md:table-cell">
                                {c.instagram || '—'}
                              </td>
                              <td className="px-3 py-2 text-slate-500 hidden lg:table-cell truncate max-w-[180px]">
                                {c.email || '—'}
                              </td>
                              <td className="px-3 py-2 text-slate-400 hidden lg:table-cell">—</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex items-center justify-center gap-4 text-sm text-slate-600">
                <button
                  type="button"
                  disabled={safePage <= 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="p-1 rounded-lg border border-slate-200 disabled:opacity-30 hover:bg-slate-50"
                >
                  ‹
                </button>
                <span>
                  {filtered.length === 0 ? '0' : `${fromIdx}-${toIdx}`} de {filtered.length}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="p-1 rounded-lg border border-slate-200 disabled:opacity-30 hover:bg-slate-50"
                >
                  ›
                </button>
              </div>
            </div>
          )}

          {step === 'paste' && (
            <div className="space-y-3">
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Cole sua lista aqui"
                rows={12}
                className="w-full min-h-[220px] rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-400 resize-y"
              />
              <p className="text-xs text-slate-500">
                Números com 10 a 15 dígitos serão detectados automaticamente (linhas, vírgulas ou
                espaços).
                {pasteText.trim() ? (
                  <span className="ml-1 font-medium text-slate-700">
                    {pasteNumbers.length} número(s) único(s)
                  </span>
                ) : null}
              </p>
            </div>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 shrink-0">
          {step === 'choice' ? (
            <>
              <button
                type="button"
                onClick={handleSendAll}
                disabled={sendingAll}
                className="text-sm font-medium text-violet-600 hover:text-violet-800 hover:underline disabled:opacity-50"
              >
                {sendingAll ? 'Carregando…' : 'Enviar para todos os contatos'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-5 rounded-lg border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50"
              >
                Voltar
              </button>
            </>
          ) : (
            <>
              <div />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('choice')}
                  className="h-10 px-5 rounded-lg border border-violet-200 text-violet-700 text-sm font-semibold hover:bg-violet-50"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  disabled={
                    step === 'contacts'
                      ? selectedIds.size === 0
                      : pasteNumbers.length === 0
                  }
                  onClick={() => {
                    if (step === 'contacts') {
                      const ids = Array.from(selectedIds);
                      onApply({
                        mode: 'contacts',
                        count: ids.length,
                        contactIds: ids,
                      });
                      onClose();
                    } else {
                      onApply({
                        mode: 'paste',
                        count: pasteNumbers.length,
                        pasteRaw: pasteText,
                      });
                      onClose();
                    }
                  }}
                  className="h-10 px-5 rounded-lg bg-violet-600 text-white text-sm font-semibold hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-2"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  Definir
                </button>
              </div>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}

function IllustrationFilter({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 280 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <rect width="280" height="140" rx="12" fill="#F0F9FF" />
      <path
        d="M90 28h100c6 0 10 4 10 10v56c0 6-4 10-10 10H90c-6 0-10-4-10-10V38c0-6 4-10 10-10z"
        fill="#BAE6FD"
      />
      <path d="M85 62h110l-36 22-18-12-18 12-38-22z" fill="#38BDF8" opacity="0.5" />
      <circle cx="118" cy="48" r="8" fill="#F1F5F9" stroke="#64748B" strokeWidth="2" />
      <circle cx="140" cy="42" r="8" fill="#F1F5F9" stroke="#64748B" strokeWidth="2" />
      <circle cx="162" cy="48" r="8" fill="#F1F5F9" stroke="#64748B" strokeWidth="2" />
      <path
        d="M200 24l8 20h20l-16 12 6 20-18-12-18 12 6-20-16-12h20l8-20z"
        fill="#FBBF24"
        opacity="0.9"
      />
      <rect x="48" y="88" width="6" height="36" rx="2" fill="#94A3B8" />
      <circle cx="51" cy="84" r="10" fill="#FCA5A5" />
      <path d="M46 78c4-2 10-2 14 2" stroke="#7F1D1D" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function IllustrationList({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 280 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <rect width="280" height="140" rx="12" fill="#FAF5FF" />
      <rect x="168" y="28" width="72" height="88" rx="8" fill="#E9D5FF" stroke="#A855F7" strokeWidth="2" />
      <rect x="178" y="40" width="52" height="8" rx="2" fill="#C4B5FD" />
      <rect x="178" y="54" width="40" height="6" rx="2" fill="#DDD6FE" />
      <path d="M56 36h48v6H56zM56 50h36v6H56zM56 64h52v6H56z" fill="#CBD5E1" />
      <path d="M120 32l16 8-16 8V32z" fill="#F472B6" />
      <path d="M132 48h32M132 58h28M132 68h36" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
      <circle cx="72" cy="100" r="12" fill="#FCA5A5" />
      <rect x="88" y="92" width="40" height="16" rx="4" fill="#E2E8F0" />
    </svg>
  );
}
