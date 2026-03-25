import { useSettings } from '../context/SettingsContext';

function parseHHMM(s: string): { h: number; m: number } | null {
  const [a, b] = String(s || '').split(':');
  const h = parseInt(a, 10);
  const m = parseInt(b, 10);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return { h, m };
}

export function toHHMM(h: number, m: number): string {
  return `${String(Math.max(0, Math.min(23, h))).padStart(2, '0')}:${String(Math.max(0, Math.min(59, m))).padStart(2, '0')}`;
}

function to12h(h24: number, m: number): { h12: number; m: number; ap: 'AM' | 'PM' } {
  const ap: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  let h12 = h24 % 12;
  if (h12 === 0) h12 = 12;
  return { h12, m, ap };
}

function from12h(h12: number, m: number, ap: 'AM' | 'PM'): { h: number; m: number } {
  if (ap === 'AM') {
    const h = h12 === 12 ? 0 : h12;
    return { h, m };
  }
  const h = h12 === 12 ? 12 : h12 + 12;
  return { h, m };
}

type ScheduleTimeFieldProps = {
  value: string;
  onChange: (hhmm24: string) => void;
  /** 24h: aplicado ao &lt;input type="time" /&gt;; 12h: aplicado ao container dos selects. */
  className?: string;
  disabled?: boolean;
  /** Se definido, sobrescreve o formato global (Configurações Gerais). */
  is24Hour?: boolean;
};

/**
 * Horário para agendamento: 24h → &lt;input type="time" /&gt;; 12h → selects HH : MM AM/PM.
 * O valor sempre em 24h (HH:mm) para o payload ISO.
 */
export function ScheduleTimeField({ value, onChange, className, disabled, is24Hour }: ScheduleTimeFieldProps) {
  const { settings } = useSettings();
  const use24 = is24Hour ?? settings.timeFormat === '24h';
  const parsed = parseHHMM(value) ?? { h: 8, m: 0 };
  const { h12, m, ap } = to12h(parsed.h, parsed.m);

  /** Evita &lt;input type="time" /&gt; (picker do SO pode forçar 12h). Modo 24h = colunas 00–23 e 00–59. */
  if (use24) {
    const hours24 = Array.from({ length: 24 }, (_, i) => i);
    const minutes = Array.from({ length: 60 }, (_, i) => i);
    const select24 =
      'appearance-none rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 min-w-[3.35rem] py-2 px-2 text-[13px] font-medium tabular-nums text-slate-800 dark:text-slate-100 accent-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/35 focus:border-emerald-500/55 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-sm';

    return (
      <div className={`flex flex-wrap items-center gap-1 w-full min-h-[36px] ${className ?? ''}`}>
        <select
          value={parsed.h}
          disabled={disabled}
          onChange={(e) => onChange(toHHMM(Number(e.target.value), parsed.m))}
          className={select24}
          aria-label="Hora (24h)"
        >
          {hours24.map((h) => (
            <option key={h} value={h} className="bg-white dark:bg-slate-800">
              {String(h).padStart(2, '0')}
            </option>
          ))}
        </select>
        <span className="text-slate-500 dark:text-slate-400 font-bold select-none">:</span>
        <select
          value={parsed.m}
          disabled={disabled}
          onChange={(e) => onChange(toHHMM(parsed.h, Number(e.target.value)))}
          className={select24}
          aria-label="Minutos"
        >
          {minutes.map((mi) => (
            <option key={mi} value={mi} className="bg-white dark:bg-slate-800">
              {String(mi).padStart(2, '0')}
            </option>
          ))}
        </select>
      </div>
    );
  }

  const hours = Array.from({ length: 12 }, (_, i) => i + 1);
  const minutes = Array.from({ length: 60 }, (_, i) => i);

  const selectBase =
    'appearance-none rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-1.5 py-1.5 text-[13px] text-slate-800 dark:text-slate-100 accent-emerald-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400/50 disabled:opacity-50 disabled:cursor-not-allowed';

  return (
    <div className={`flex flex-wrap items-center gap-1 w-full min-h-[36px] ${className ?? ''}`}>
      <select
        value={h12}
        disabled={disabled}
        onChange={(e) => {
          const nh = Number(e.target.value);
          const { h, m: mm } = from12h(nh, m, ap);
          onChange(toHHMM(h, mm));
        }}
        className={selectBase}
        aria-label="Hora"
      >
        {hours.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      <span className="text-slate-500 font-bold">:</span>
      <select
        value={m}
        disabled={disabled}
        onChange={(e) => {
          const nm = Number(e.target.value);
          const { h, m: mm } = from12h(h12, nm, ap);
          onChange(toHHMM(h, mm));
        }}
        className={selectBase}
        aria-label="Minutos"
      >
        {minutes.map((mi) => (
          <option key={mi} value={mi}>
            {String(mi).padStart(2, '0')}
          </option>
        ))}
      </select>
      <select
        value={ap}
        disabled={disabled}
        onChange={(e) => {
          const nap = e.target.value as 'AM' | 'PM';
          const { h, m: mm } = from12h(h12, m, nap);
          onChange(toHHMM(h, mm));
        }}
        className={`${selectBase} min-w-[3.25rem] shadow-sm`}
        aria-label="AM ou PM"
      >
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
    </div>
  );
}
