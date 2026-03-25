import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Hash, Phone, Search } from 'lucide-react';
import {
  COUNTRY_DDI_OPTIONS_SORTED,
  getCountryDdiOption,
  type CountryDdiOption,
} from '../data/countryDdiOptions';
import { flagEmojiFromIso2 } from '../utils/flagEmoji';
import {
  digitsOnly,
  exampleZeroPlaceholder,
  formatNationalDigits,
  placeholderFromGroups,
} from '../utils/phoneNationalFormat';

type PhoneDdiFieldProps = {
  ddi: string;
  onDdiChange: (ddi: string) => void;
  /** Apenas dígitos do número nacional (sem DDI). */
  nationalDigits: string;
  onNationalDigitsChange: (digits: string) => void;
  disabled?: boolean;
  /** Largura do painel do DDI (Tailwind), ex. min-w-[200px] */
  ddiMinWidthClass?: string;
};

export function PhoneDdiField({
  ddi,
  onDdiChange,
  nationalDigits,
  onNationalDigitsChange,
  disabled,
  ddiMinWidthClass = 'min-w-[200px]',
}: PhoneDdiFieldProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(() => getCountryDdiOption(ddi), [ddi]);
  const groups = selected?.groups ?? [3, 3, 4];
  const displayNumber = formatNationalDigits(nationalDigits, groups);
  const placeholder = placeholderFromGroups(groups);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRY_DDI_OPTIONS_SORTED;
    return COUNTRY_DDI_OPTIONS_SORTED.filter(
      (row) =>
        row.label.toLowerCase().includes(q) ||
        row.value.replace('+', '').includes(q) ||
        row.iso2.toLowerCase().includes(q),
    );
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const pick = useCallback(
    (row: CountryDdiOption) => {
      onDdiChange(row.value);
      setOpen(false);
    },
    [onDdiChange],
  );

  const onNumberInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = digitsOnly(e.target.value);
    const typical = groups.reduce((a, b) => a + b, 0);
    onNationalDigitsChange(raw.slice(0, typical + 6));
  };

  const unknownDdi = ddi && !selected;

  return (
    <div className="flex gap-3 pt-1">
      <div className={`flex-1 space-y-2 ${ddiMinWidthClass}`} ref={rootRef}>
        <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
          <Hash className="w-4 h-4 text-slate-400" /> DDI
        </label>
        <div className="relative">
          <button
            type="button"
            disabled={disabled}
            onClick={() => !disabled && setOpen((v) => !v)}
            className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-sm shadow-sm transition-all hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 disabled:opacity-60"
          >
            <span className="text-lg leading-none" aria-hidden>
              {unknownDdi ? '🌐' : flagEmojiFromIso2(selected!.iso2)}
            </span>
            <span className="min-w-0 flex-1 truncate font-medium text-slate-800">
              {unknownDdi ? `${ddi} (atual)` : selected!.label.replace(/^\+[\d]+\s—\s/, '')}
            </span>
            <span className="shrink-0 text-xs font-semibold text-slate-500">{unknownDdi ? ddi : selected!.value}</span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </button>

          {open && (
            <div className="absolute left-0 right-0 top-full z-[200] mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-slate-900/5">
              <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar país ou código…"
                  className="min-w-0 flex-1 border-0 bg-transparent py-1 text-sm outline-none placeholder:text-slate-400"
                />
              </div>
              <div ref={listRef} className="max-h-56 overflow-y-auto py-1">
                {unknownDdi && (
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-slate-50"
                  >
                    <span className="text-lg">🌐</span>
                    <span className="font-medium text-slate-800">{ddi} (atual)</span>
                  </button>
                )}
                {filtered.length === 0 ? (
                  <p className="px-3 py-4 text-center text-sm text-slate-500">Nenhum país encontrado.</p>
                ) : (
                  filtered.map((row) => (
                    <button
                      key={row.value}
                      type="button"
                      onClick={() => pick(row)}
                      className={`flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm transition-colors hover:bg-indigo-50 ${
                        row.value === ddi ? 'bg-indigo-50/80' : ''
                      }`}
                    >
                      <span className="text-lg leading-none">{flagEmojiFromIso2(row.iso2)}</span>
                      <span className="min-w-0 flex-1 truncate text-slate-800">
                        {row.label.replace(/^\+[\d]+\s—\s/, '')}
                      </span>
                      <span className="shrink-0 text-xs font-semibold text-indigo-600">{row.value}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="min-w-0 flex-[2] space-y-2">
        <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
          <Phone className="w-4 h-4 text-sky-500" /> Número
        </label>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="tel-national"
          disabled={disabled}
          value={displayNumber}
          onChange={onNumberInput}
          placeholder={placeholder}
          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-mono text-[15px] tracking-wide focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all disabled:opacity-60"
        />
        <p className="text-[11px] text-slate-400">
          Ex.: {selected?.value ?? ddi} {exampleZeroPlaceholder(groups)}
        </p>
      </div>
    </div>
  );
}
