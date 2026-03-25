import { useCallback, useEffect, useState } from 'react';
import { API_URL, authHeaders } from '../config';
import { useSettings } from '../context/SettingsContext';
import { ScheduleTimeField } from '../components/ScheduleTimeField';

export type BusinessHourRow = {
  dayOfWeek: number;
  isActive: boolean;
  startTime: string;
  lunchStart: string;
  lunchEnd: string;
  endTime: string;
};

const DAY_LABELS = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

const TIMEZONE_OPTIONS = [
  { value: 'America/Noronha', label: 'Fernando de Noronha (UTC-2)' },
  { value: 'America/Sao_Paulo', label: 'Brasília / São Paulo (UTC-3)' },
  { value: 'America/Manaus', label: 'Manaus (UTC-4)' },
  { value: 'America/Rio_Branco', label: 'Rio Branco (UTC-5)' },
  { value: 'UTC', label: 'UTC' },
  { value: 'Europe/Lisbon', label: 'Lisboa' },
  { value: 'Europe/London', label: 'Londres' },
  { value: 'America/New_York', label: 'Nova York' },
];

function defaultRows(): BusinessHourRow[] {
  return Array.from({ length: 7 }, (_, d) => ({
    dayOfWeek: d,
    isActive: true,
    startTime: '08:00',
    lunchStart: '12:00',
    lunchEnd: '13:00',
    endTime: '18:00',
  }));
}

type ApiPayload = {
  timezone: string;
  offlineAutoReplyEnabled: boolean;
  offlineMessage: string;
  hours: BusinessHourRow[];
};

export type BusinessHoursProps = {
  /** Alinhado às Configurações Gerais; se omitido, usa `useSettings()`. */
  is24Hour?: boolean;
};

export function BusinessHours({ is24Hour: is24HourProp }: BusinessHoursProps = {}) {
  const { settings } = useSettings();
  const is24 = is24HourProp ?? settings.timeFormat === '24h';
  const [timezone, setTimezone] = useState('America/Sao_Paulo');
  const [hours, setHours] = useState<BusinessHourRow[]>(defaultRows);
  const [offlineAutoReply, setOfflineAutoReply] = useState(false);
  const [offlineMessage, setOfflineMessage] = useState('');
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedOk, setSavedOk] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/settings/business-hours`, {
        headers: authHeaders(),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => '');
        throw new Error(t || `Erro ${res.status}`);
      }
      const data = (await res.json()) as ApiPayload;
      setTimezone(data.timezone || 'America/Sao_Paulo');
      const sorted = [...(data.hours?.length ? data.hours : defaultRows())].sort(
        (a, b) => a.dayOfWeek - b.dayOfWeek,
      );
      setHours(
        sorted.map((h) => ({
          ...h,
          startTime: (h.startTime || '08:00:00').slice(0, 5),
          lunchStart: (h.lunchStart || '12:00:00').slice(0, 5),
          lunchEnd: (h.lunchEnd || '13:00:00').slice(0, 5),
          endTime: (h.endTime || '18:00:00').slice(0, 5),
        })),
      );
      setOfflineAutoReply(Boolean(data.offlineAutoReplyEnabled));
      setOfflineMessage(
        data.offlineMessage ||
          'Olá! No momento estamos em horário de descanso. Responderemos sua mensagem o mais breve possível.',
      );
      setDirty(false);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const updateRow = (idx: number, patch: Partial<BusinessHourRow>) => {
    setHours((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
    setDirty(true);
    setSavedOk(false);
  };

  const onSave = async () => {
    setSaving(true);
    setError(null);
    setSavedOk(false);
    try {
      const body: ApiPayload = {
        timezone,
        offlineAutoReplyEnabled: offlineAutoReply,
        offlineMessage,
        hours: hours.map((h) => ({
          dayOfWeek: h.dayOfWeek,
          isActive: h.isActive,
          startTime: h.startTime.length === 5 ? `${h.startTime}:00` : h.startTime,
          lunchStart: h.lunchStart.length === 5 ? `${h.lunchStart}:00` : h.lunchStart,
          lunchEnd: h.lunchEnd.length === 5 ? `${h.lunchEnd}:00` : h.lunchEnd,
          endTime: h.endTime.length === 5 ? `${h.endTime}:00` : h.endTime,
        })),
      };
      const res = await fetch(`${API_URL}/settings/business-hours`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => '');
        throw new Error(t || `Erro ${res.status}`);
      }
      setDirty(false);
      setSavedOk(true);
      await load();
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setSaving(false);
    }
  };

  const onCancel = () => void load();

  if (loading) {
    return (
      <div className="py-12 text-center text-slate-500 text-sm">Carregando horários…</div>
    );
  }

  return (
    <div className="animate-in fade-in duration-300">
      <h2 className="text-xl font-bold text-slate-800 mb-2 mt-2">Horário de atendimento</h2>
      <p className="text-[13px] text-slate-500 dark:text-slate-400 mb-4 max-w-2xl leading-relaxed">
        Defina o horário de atendimento da sua empresa para que o NeoZap possa calcular a qualidade do
        atendimento e enviar respostas automáticas fora do expediente.
      </p>

      <div className="mb-6 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-4 py-3 text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
        <strong className="text-slate-800 dark:text-slate-100">Formato de hora nas telas:</strong>{' '}
        {settings.timeFormat === '24h' ? '24 horas (ex.: 21:30)' : '12 horas com AM/PM'}.{' '}
        <strong className="text-slate-800 dark:text-slate-100">Fuso de exibição global:</strong>{' '}
        {settings.timezone}. Ajuste em <strong>Ajustes → Configurações Gerais</strong>.
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">
          {error}
        </div>
      )}
      {savedOk && !dirty && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">
          Configurações salvas com sucesso.
        </div>
      )}

      <div className="mb-4">
        <h3 className="text-[14px] font-bold text-slate-700 mb-4">Horários de atendimento</h3>

        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table
              className={`w-full text-left border-collapse ${is24 ? 'min-w-[720px]' : 'min-w-[960px]'}`}
            >
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80">
                  <th className="py-3 px-4 text-[13px] font-bold text-slate-700 w-36">Dia da semana</th>
                  <th className="py-3 px-4 text-[13px] font-bold text-slate-700 w-24">Ativo</th>
                  <th className="py-3 px-4 text-[13px] font-bold text-slate-700">Início</th>
                  <th className="py-3 px-4 text-[13px] font-bold text-slate-700">Almoço (início)</th>
                  <th className="py-3 px-4 text-[13px] font-bold text-slate-700">Almoço (fim)</th>
                  <th className="py-3 px-4 text-[13px] font-bold text-slate-700">Fim</th>
                </tr>
              </thead>
              <tbody>
                {hours.map((row, idx) => (
                  <tr
                    key={row.dayOfWeek}
                    className={`border-b border-slate-100 last:border-0 hover:bg-slate-50/50 transition-colors ${
                      !row.isActive ? 'opacity-60' : ''
                    }`}
                  >
                    <td className="py-3 px-4 text-[13px] text-slate-600 font-medium">
                      {DAY_LABELS[row.dayOfWeek] ?? idx}
                    </td>
                    <td className="py-3 px-4">
                      <label className="relative inline-flex items-center cursor-pointer mt-1">
                        <input
                          type="checkbox"
                          className="sr-only peer"
                          checked={row.isActive}
                          onChange={(e) => updateRow(idx, { isActive: e.target.checked })}
                        />
                        <span className="w-8 h-4 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600" />
                      </label>
                    </td>
                    {(['startTime', 'lunchStart', 'lunchEnd', 'endTime'] as const).map((field) => (
                      <td key={field} className={`py-3 px-2 sm:px-3 ${is24 ? '' : 'min-w-[11rem]'}`}>
                        <div
                          className={`min-h-9 border border-slate-300 rounded-lg flex items-center bg-white focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500 transition-all ${
                            is24 ? 'px-2 w-[7.25rem]' : 'px-1.5 py-0.5 w-full max-w-[13rem]'
                          }`}
                        >
                          <ScheduleTimeField
                            value={row[field]}
                            disabled={!row.isActive}
                            is24Hour={is24}
                            onChange={(v) => updateRow(idx, { [field]: v } as Partial<BusinessHourRow>)}
                            className={
                              is24
                                ? 'text-[13px] text-slate-600 w-full min-w-0 focus:outline-none bg-transparent disabled:opacity-50 tabular-nums h-9'
                                : ''
                            }
                          />
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="mt-8 mb-8">
        <label className="block text-[13px] font-bold text-slate-700 mb-1.5">Fuso horário (IANA)</label>
        <select
          value={timezone}
          onChange={(e) => {
            setTimezone(e.target.value);
            setDirty(true);
            setSavedOk(false);
          }}
          className="w-full max-w-xl h-10 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition-all text-sm text-slate-600 bg-white"
        >
          {!TIMEZONE_OPTIONS.some((o) => o.value === timezone) && (
            <option value={timezone}>{timezone}</option>
          )}
          {TIMEZONE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-8 pt-6 border-t border-slate-200">
        <div className="flex items-start gap-4 mb-4">
          <div className="flex-1">
            <h3 className="text-[14px] font-bold text-slate-700 mb-0.5">Resposta automática (fora do horário)</h3>
            <p className="text-[12px] text-slate-500 leading-relaxed">
              Quando desativado, nenhum texto automático é enviado, mas o robô e o protocolo ficam bloqueados
              fora do expediente.
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer mt-1 shrink-0">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={offlineAutoReply}
              onChange={(e) => {
                setOfflineAutoReply(e.target.checked);
                setDirty(true);
                setSavedOk(false);
              }}
            />
            <span className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600" />
          </label>
        </div>

        {offlineAutoReply && (
          <div className="animate-in fade-in slide-in-from-top-2 duration-300">
            <textarea
              className="w-full h-28 p-3 rounded-lg border border-emerald-200 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all text-sm text-slate-600 bg-white resize-none"
              value={offlineMessage}
              onChange={(e) => {
                setOfflineMessage(e.target.value);
                setDirty(true);
                setSavedOk(false);
              }}
              placeholder="Use [NOME_CONTATO] para personalizar."
            />
          </div>
        )}
      </div>

      <div className="mt-12 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-6">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving || !dirty}
          className="px-6 py-2.5 rounded-lg border border-slate-300 text-sm font-bold text-slate-600 hover:bg-slate-50 focus:outline-none transition-colors shadow-sm disabled:opacity-40"
        >
          Descartar alterações
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={saving || !dirty}
          className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:hover:bg-emerald-600 text-white font-bold rounded-lg px-8 py-3 shadow-lg transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-300"
        >
          {saving ? 'Salvando…' : 'Salvar Configurações'}
        </button>
      </div>
    </div>
  );
}
