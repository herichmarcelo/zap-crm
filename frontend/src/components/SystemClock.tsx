/**
 * Atenção: Relógio do sistema no header — lê `time_format` (12h/24h) e `timezone` do SettingsContext.
 * Uma linha: `dd/MM/yyyy  HH:mm:ss` (ou AM/PM), fonte monoespaçada, atualização a cada 1s.
 */
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../context/SettingsContext';

function formatSystemClockLine(now: Date, timeZone: string, hour12: boolean): string {
  const datePart = new Intl.DateTimeFormat('pt-BR', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(now);

  const timePart = new Intl.DateTimeFormat('pt-BR', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12,
    hourCycle: hour12 ? 'h12' : 'h23',
  }).format(now);

  return `${datePart}  ${timePart}`;
}

export function SystemClock() {
  const { settings } = useSettings();
  const [line, setLine] = useState('');
  const [iso, setIso] = useState('');

  const tick = useCallback(() => {
    const now = new Date();
    const tz = (settings.timezone || 'America/Sao_Paulo').trim() || 'America/Sao_Paulo';
    const hour12 = settings.timeFormat === '12h';
    try {
      setLine(formatSystemClockLine(now, tz, hour12));
      setIso(now.toISOString());
    } catch {
      setLine('—');
      setIso('');
    }
  }, [settings.timezone, settings.timeFormat]);

  useEffect(() => {
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [tick]);

  return (
    <div
      className="hidden lg:flex flex-col items-end justify-center shrink-0 pr-2 mr-1 min-w-[200px]"
      title="Horário do sistema (fuso e formato 12h/24h nas Configurações Gerais)"
    >
      <time
        dateTime={iso || undefined}
        className="font-mono text-sm font-bold tabular-nums tracking-tight text-slate-600 dark:text-slate-300 whitespace-nowrap text-right leading-tight"
        aria-live="polite"
      >
        {line || '—'}
      </time>
    </div>
  );
}
