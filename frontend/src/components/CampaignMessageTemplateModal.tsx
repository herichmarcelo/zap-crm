import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Clock,
  Headphones,
  MessageSquare,
  Plus,
  Rocket,
  Repeat2,
  Search,
  X,
} from 'lucide-react';

export type TemplateCategoryFilter =
  | 'all'
  | 'scheduled'
  | 'support'
  | 'campaigns'
  | 'sequences';

export type MessageTemplateRecord = {
  id: string;
  name: string;
  /** Filtro da lista (Campanhas, etc.) */
  listCategory: Exclude<TemplateCategoryFilter, 'all'>;
  body: string;
  footer?: string;
  templateCategory: 'utility' | 'marketing';
  draft?: boolean;
};

const CATEGORY_OPTIONS: {
  id: TemplateCategoryFilter;
  label: string;
  Icon: typeof MessageSquare;
}[] = [
  { id: 'all', label: 'Todos os modelos', Icon: MessageSquare },
  { id: 'scheduled', label: 'Mensagens agendadas', Icon: Clock },
  { id: 'support', label: 'Atendimento', Icon: Headphones },
  { id: 'campaigns', label: 'Campanhas', Icon: Rocket },
  { id: 'sequences', label: 'Sequências', Icon: Repeat2 },
];

function WhatsAppGlyph({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

type Props = {
  open: boolean;
  onClose: () => void;
  channelBadge: string;
  templates: MessageTemplateRecord[];
  onTemplatesChange: (next: MessageTemplateRecord[]) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
};

type View = 'list' | 'create';

const BODY_MAX = 3500;
const FOOTER_MAX = 60;
const NAME_MAX = 100;

export function CampaignMessageTemplateModal({
  open,
  onClose,
  channelBadge,
  templates,
  onTemplatesChange,
  selectedId,
  onSelect,
}: Props) {
  const [view, setView] = useState<View>('list');
  const [filterCat, setFilterCat] = useState<TemplateCategoryFilter>('campaigns');
  const [filterOpen, setFilterOpen] = useState(false);
  const [search, setSearch] = useState('');
  const filterRef = useRef<HTMLDivElement>(null);

  const [draftName, setDraftName] = useState('');
  const [draftBody, setDraftBody] = useState(
    'Olá *[NOME]*, seu produto foi enviado. Estamos disponíveis para mais informações. Att.: *[ATENDENTE]* Equipe Nome da Empresa',
  );
  const [draftFooter, setDraftFooter] = useState('');
  const [draftTplCategory, setDraftTplCategory] = useState<'utility' | 'marketing'>('marketing');
  const [draftTeams, setDraftTeams] = useState('all');
  const [draftFlag, setDraftFlag] = useState(false);

  useEffect(() => {
    if (!open) return;
    setView('list');
    setSearch('');
    setFilterOpen(false);
  }, [open]);

  useEffect(() => {
    if (!filterOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [filterOpen]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      if (filterCat !== 'all' && t.listCategory !== filterCat) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.body.toLowerCase().includes(q)
      );
    });
  }, [templates, filterCat, search]);

  const activeFilterLabel =
    CATEGORY_OPTIONS.find((c) => c.id === filterCat)?.label ?? 'Campanhas';

  const resetCreateForm = () => {
    setDraftName('');
    setDraftBody(
      'Olá *[NOME]*, seu produto foi enviado. Estamos disponíveis para mais informações. Att.: *[ATENDENTE]* Equipe Nome da Empresa',
    );
    setDraftFooter('');
    setDraftTplCategory('marketing');
    setDraftTeams('all');
    setDraftFlag(false);
  };

  const handleSaveNew = () => {
    const name = draftName.trim() || 'Novo modelo';
    const id = `tpl-${Date.now()}`;
    const row: MessageTemplateRecord = {
      id,
      name,
      listCategory: 'campaigns',
      body: draftBody.slice(0, BODY_MAX),
      footer: draftFooter.slice(0, FOOTER_MAX) || undefined,
      templateCategory: draftTplCategory,
      draft: draftFlag,
    };
    onTemplatesChange([row, ...templates]);
    onSelect(id);
    resetCreateForm();
    setView('list');
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50">
      <div
        className={`bg-white rounded-2xl shadow-2xl w-full flex flex-col max-h-[min(92vh,820px)] overflow-hidden ${
          view === 'create' ? 'max-w-5xl' : 'max-w-lg'
        }`}
      >
        {view === 'list' ? (
          <>
            <header className="flex items-start gap-3 px-5 pt-5 pb-3 border-b border-slate-100 shrink-0">
              <div className="w-10 h-10 rounded-lg bg-pink-500 flex items-center justify-center shrink-0 shadow-sm">
                <MessageSquare className="w-5 h-5 text-white" strokeWidth={2} />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-lg font-semibold text-slate-900">Modelo de mensagem</h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Selecione ou crie um novo modelo de mensagem
                </p>
                <div className="flex items-center gap-2 mt-3 text-sm text-slate-600">
                  <span className="text-slate-500">Canal:</span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-800">
                    <WhatsAppGlyph className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="font-medium">{channelBadge}</span>
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full text-slate-500 hover:bg-slate-100"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="px-5 py-4 space-y-3 flex-1 min-h-0 flex flex-col">
              <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                <div className="flex-1 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Pesquisar modelo de mensagem"
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetCreateForm();
                    setView('create');
                  }}
                  className="h-10 px-4 rounded-xl bg-violet-600 text-white text-sm font-semibold hover:bg-violet-700 shrink-0 flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Novo
                </button>
              </div>

              <div className="relative shrink-0" ref={filterRef}>
                <button
                  type="button"
                  onClick={() => setFilterOpen((o) => !o)}
                  className="w-full flex items-center justify-between gap-2 h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <span className="truncate">{activeFilterLabel}</span>
                  <ChevronDown className={`w-4 h-4 shrink-0 transition ${filterOpen ? 'rotate-180' : ''}`} />
                </button>
                {filterOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-10 rounded-xl border border-slate-200 bg-white shadow-lg py-1 max-h-56 overflow-auto">
                    {CATEGORY_OPTIONS.map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setFilterCat(id);
                          setFilterOpen(false);
                        }}
                        className={`w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left hover:bg-slate-50 ${
                          filterCat === id ? 'bg-violet-50 text-violet-900' : 'text-slate-700'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-slate-500 shrink-0" />
                        <span className="flex-1">{label}</span>
                        {filterCat === id ? (
                          <Check className="w-4 h-4 text-violet-600 shrink-0" />
                        ) : null}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex-1 min-h-[200px] overflow-auto rounded-xl border border-slate-100 bg-slate-50/50">
                {filtered.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-12 px-4">
                    Nenhum modelo de mensagem foi encontrado
                  </p>
                ) : (
                  <ul className="p-2 space-y-1">
                    {filtered.map((t) => (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelect(t.id);
                            onClose();
                          }}
                          className={`w-full text-left rounded-lg px-3 py-2.5 text-sm transition ${
                            selectedId === t.id
                              ? 'bg-violet-100 text-violet-900 font-medium ring-1 ring-violet-200'
                              : 'hover:bg-white text-slate-800 border border-transparent hover:border-slate-200'
                          }`}
                        >
                          <span className="block font-medium">{t.name}</span>
                          {t.draft ? (
                            <span className="text-xs text-amber-600">Rascunho</span>
                          ) : null}
                          <span className="block text-xs text-slate-500 line-clamp-2 mt-0.5">
                            {t.body}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            <header className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Novo modelo de mensagem</h2>
                <p className="text-sm text-slate-500">Campanha · conteúdo e parâmetros</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetCreateForm();
                  setView('list');
                }}
                className="p-2 rounded-full text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="flex-1 min-h-0 overflow-auto px-5 py-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                    Prévia
                  </p>
                  <div className="flex gap-2">
                    {(['Foto', 'Vídeo', 'Documento'] as const).map((lbl) => (
                      <div
                        key={lbl}
                        className="w-12 h-12 rounded-full border-2 border-dashed border-slate-200 flex items-center justify-center text-[10px] text-slate-400 text-center leading-tight px-1"
                      >
                        {lbl}
                      </div>
                    ))}
                  </div>
                  <div>
                    <textarea
                      value={draftBody}
                      onChange={(e) => setDraftBody(e.target.value.slice(0, BODY_MAX))}
                      rows={6}
                      className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-200 resize-y min-h-[140px]"
                    />
                    <div className="flex justify-end items-center gap-2 mt-1 text-xs text-slate-500">
                      <span>
                        {draftBody.length}/{BODY_MAX}
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Mensagem de rodapé</label>
                    <input
                      value={draftFooter}
                      onChange={(e) => setDraftFooter(e.target.value.slice(0, FOOTER_MAX))}
                      maxLength={FOOTER_MAX}
                      placeholder="Até 60 caracteres"
                      className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
                    />
                    <span className="text-xs text-slate-400">{draftFooter.length}/{FOOTER_MAX}</span>
                  </div>
                  <button
                    type="button"
                    className="text-sm font-medium text-violet-600 hover:underline"
                    onClick={() => {}}
                  >
                    + Adicionar botão
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">
                      Nome <span className="text-rose-500">*</span>
                    </label>
                    <input
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value.slice(0, NAME_MAX))}
                      placeholder="Nome do modelo"
                      className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
                    />
                    <span className="text-xs text-slate-400">{draftName.length}/{NAME_MAX}</span>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Canal</label>
                    <div className="mt-1 h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm flex items-center text-slate-700">
                      {channelBadge}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Disponível para</label>
                    <select
                      value={draftTeams}
                      onChange={(e) => setDraftTeams(e.target.value)}
                      className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white"
                    >
                      <option value="all">Todas as equipes</option>
                      <option value="one">Equipe atual</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Categoria</label>
                    <select
                      value={draftTplCategory}
                      onChange={(e) =>
                        setDraftTplCategory(e.target.value as 'utility' | 'marketing')
                      }
                      className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white"
                    >
                      <option value="utility">Utilidade</option>
                      <option value="marketing">Marketing</option>
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                      <strong>Utilidade:</strong> pedidos de informação, status, faturas.{' '}
                      <strong>Marketing:</strong> campanhas e reativação de conversas.
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-600 mb-2">Parâmetros</p>
                    <div className="rounded-lg border border-slate-200 overflow-hidden text-xs">
                      <div className="grid grid-cols-4 gap-px bg-slate-200">
                        <div className="bg-slate-50 px-2 py-2 font-medium text-slate-600">Nome</div>
                        <div className="bg-slate-50 px-2 py-2 font-medium text-slate-600">Tipo</div>
                        <div className="bg-slate-50 px-2 py-2 font-medium text-slate-600">Variável</div>
                        <div className="bg-slate-50 px-2 py-2 font-medium text-slate-600">Exemplo</div>
                        {(['NOME', 'ATENDENTE'] as const).map((param) => (
                          <div key={param} className="contents">
                            <div className="bg-white px-2 py-2 font-medium">{param}</div>
                            <div className="bg-white px-2 py-2 text-slate-600">Texto</div>
                            <div className="bg-white px-2 py-2 text-slate-600">
                              Informar no momento do envio
                            </div>
                            <div className="bg-white px-2 py-2">
                              <input
                                className="w-full border border-slate-200 rounded px-1 py-0.5 text-[11px]"
                                placeholder="Exemplo de uso"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-t border-slate-100 bg-slate-50/80 shrink-0">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draftFlag}
                  onChange={(e) => setDraftFlag(e.target.checked)}
                  className="rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                />
                Rascunho
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetCreateForm();
                    setView('list');
                  }}
                  className="h-10 px-4 rounded-lg border border-violet-200 text-violet-700 text-sm font-semibold hover:bg-violet-50"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={handleSaveNew}
                  className="h-10 px-5 rounded-lg bg-violet-600 text-white text-sm font-semibold hover:bg-violet-700"
                >
                  Salvar
                </button>
              </div>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}

export function defaultCampaignTemplates(): MessageTemplateRecord[] {
  return [
    {
      id: '1',
      name: 'Boas-vindas',
      listCategory: 'campaigns',
      body: 'Olá! Bem-vindo(a) à nossa empresa. Como podemos ajudar?',
      templateCategory: 'marketing',
    },
    {
      id: '2',
      name: 'Promoção / oferta',
      listCategory: 'campaigns',
      body: 'Temos uma oferta especial para você. Responda para saber mais!',
      templateCategory: 'marketing',
    },
    {
      id: '3',
      name: 'Lembrete de agendamento',
      listCategory: 'scheduled',
      body: 'Olá, lembramos do seu agendamento. Confirme por aqui, por favor.',
      templateCategory: 'utility',
    },
  ];
}
