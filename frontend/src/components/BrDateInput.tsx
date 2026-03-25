import { useCallback, useId, useState } from 'react';
import type { DateFormatSetting } from '../context/SettingsContext';

/** Converte dd/mm/aaaa ou mm/dd/aaaa → yyyy-mm-dd (ISO data). */
export function parseLocalizedDateToIso(value: string, format: DateFormatSetting): string {
  const parts = String(value || '')
    .trim()
    .split('/')
    .map((s) => s.trim());
  if (parts.length !== 3) return '';
  let day: number;
  let month: number;
  const year = Number(parts[2]);
  if (format === 'MM/DD/YYYY') {
    month = Number(parts[0]);
    day = Number(parts[1]);
  } else {
    day = Number(parts[0]);
    month = Number(parts[1]);
  }
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return '';
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) return '';
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** yyyy-mm-dd → string localizada */
export function isoToLocalized(iso: string, format: DateFormatSetting): string {
  if (!iso || iso.length < 10) return '';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return '';
  if (format === 'MM/DD/YYYY') return `${m}/${d}/${y}`;
  return `${d}/${m}/${y}`;
}

function digitsMask(digits: string, format: DateFormatSetting): string {
  const d = digits.slice(0, 8);
  if (d.length === 0) return '';
  if (format === 'MM/DD/YYYY') {
    if (d.length <= 2) return d;
    if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
    return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4, 8)}`;
  }
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4, 8)}`;
}

const inputClass =
  'w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800/80 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500/50 transition-colors';

type BrDateInputProps = {
  value: string;
  /** Valor exibido em DD/MM/AAAA ou MM/DD/AAAA conforme `dateFormat`. */
  onChange: (localized: string) => void;
  dateFormat: DateFormatSetting;
  disabled?: boolean;
  className?: string;
  id?: string;
  'aria-invalid'?: boolean;
};

/**
 * Campo de data sem &lt;input type="date" /&gt; (evita MM/DD do SO).
 * Locale pt-BR: use dateFormat &quot;DD/MM/YYYY&quot;.
 */
export function BrDateInput({
  value,
  onChange,
  dateFormat,
  disabled,
  className = '',
  id,
  'aria-invalid': ariaInvalid,
}: BrDateInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [touched, setTouched] = useState(false);

  const placeholder = dateFormat === 'MM/DD/YYYY' ? 'mm/dd/aaaa' : 'dd/mm/aaaa';

  const handleChange = useCallback(
    (raw: string) => {
      const digits = raw.replace(/\D/g, '');
      onChange(digitsMask(digits, dateFormat));
    },
    [dateFormat, onChange],
  );

  const onBlur = useCallback(() => {
    setTouched(true);
    const iso = parseLocalizedDateToIso(value, dateFormat);
    if (iso) {
      onChange(isoToLocalized(iso, dateFormat));
    }
  }, [value, dateFormat, onChange]);

  const invalid = touched && value.length >= 8 && !parseLocalizedDateToIso(value, dateFormat);

  return (
    <input
      id={inputId}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      spellCheck={false}
      placeholder={placeholder}
      maxLength={10}
      disabled={disabled}
      value={value}
      onChange={(e) => handleChange(e.target.value)}
      onBlur={onBlur}
      aria-invalid={ariaInvalid ?? invalid}
      lang="pt-BR"
      className={`${inputClass} ${className}`}
    />
  );
}
