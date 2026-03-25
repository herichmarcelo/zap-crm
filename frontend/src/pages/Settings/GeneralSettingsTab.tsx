import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Globe2, Loader2, Monitor, Moon, Sun, Clock } from 'lucide-react';
import { useGeneralSettings, type ThemeSetting, type TimeFormatSetting } from '../../context/SettingsContext';

function getTimeZoneList(): string[] {
  try {
    const fn = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf;
    if (typeof fn === 'function') return fn.call(Intl, 'timeZone');
  } catch {
    /* ignore */
  }
  return [
    'America/Sao_Paulo',
    'America/Fortaleza',
    'America/Manaus',
    'America/New_York',
    'UTC',
    'Europe/Lisbon',
    'Europe/London',
  ];
}

export function GeneralSettingsTab() {
  const {
    settings,
    loading,
    error: settingsLoadError,
    updateSettings,
    formatAppDateTime,
    previewTheme,
    previewTimeFormat,
    reload,
  } = useGeneralSettings();

  const [tzSearch, setTzSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const [timeFormat, setTimeFormat] = useState<TimeFormatSetting>(settings.timeFormat);
  const [timezone, setTimezone] = useState(settings.timezone);
  const [themeLocal, setThemeLocal] = useState<ThemeSetting>(settings.theme);
  const [language, setLanguage] = useState(settings.language);

  useEffect(() => {
    setTimeFormat(settings.timeFormat);
    setTimezone(settings.timezone);
    setThemeLocal(settings.theme);
    setLanguage(settings.language);
  }, [settings]);

  /** Pré-visualização do tema no &lt;html&gt; ao escolher os cards (sem salvar ainda). */
  useEffect(() => {
    previewTheme(themeLocal);
  }, [themeLocal, previewTheme]);

  const zones = useMemo(() => getTimeZoneList(), []);
  const filteredZones = useMemo(() => {
    const q = tzSearch.trim().toLowerCase();
    if (!q) return zones;
    return zones.filter((z) => z.toLowerCase().includes(q));
  }, [zones, tzSearch]);

  const previewNow = useMemo(() => formatAppDateTime(new Date()), [formatAppDateTime]);

  const onSave = useCallback(async () => {
    setSaving(true);
    setError(null);
    setOk(false);
    try {
      await updateSettings({
        timeFormat,
        timezone,
        theme: themeLocal,
        language,
      });
      setOk(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  }, [timeFormat, timezone, themeLocal, language, updateSettings]);

  const dirty =
    timeFormat !== settings.timeFormat ||
    timezone !== settings.timezone ||
    themeLocal !== settings.theme ||
    language !== settings.language;

  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;

  useEffect(() => {
    return () => {
      if (dirtyRef.current) void reload();
    };
  }, [reload]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-slate-500 dark:text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin" />
        Carregando preferências…
      </div>
    );
  }

  return (
    <div className="animate-in fade-in duration-300 max-w-2xl">
      {(settingsLoadError || error) && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 px-4 py-2 text-sm text-rose-800 dark:text-rose-200">
          {settingsLoadError || error}
        </div>
      )}
      {ok && !dirty && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 px-4 py-2 text-sm text-emerald-800 dark:text-emerald-200">
          Alterações salvas com sucesso.
        </div>
      )}

      <div className="space-y-8">
        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Globe2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <h3 className="text-[15px] font-bold text-slate-800 dark:text-slate-100">Fuso horário</h3>
          </div>
          <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
            Pesquisar timezone (IANA)
          </label>
          <input
            type="search"
            value={tzSearch}
            onChange={(e) => setTzSearch(e.target.value)}
            placeholder="Ex: São Paulo, New_York…"
            className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 mb-2 text-sm"
          />
          <select
            value={timezone}
            onChange={(e) => {
              setTimezone(e.target.value);
              setOk(false);
            }}
            className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 text-sm font-medium"
          >
            {!filteredZones.includes(timezone) && (
              <option value={timezone}>{timezone}</option>
            )}
            {filteredZones.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2">
            Lista via <code className="text-[10px]">Intl.supportedValuesOf(&apos;timeZone&apos;)</code> quando
            disponível no navegador.
          </p>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-5 h-5 text-emerald-600 shrink-0" />
            <h3 className="text-[15px] font-bold text-slate-800 dark:text-slate-100">Formato de hora</h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Afeta horários no chat, lista de conversas, Kanban e o seletor de hora em <strong>Novo agendamento</strong>.
          </p>
          <div className="space-y-3">
            <label className="flex items-start gap-3 cursor-pointer group">
              <input
                type="radio"
                name="tf"
                className="mt-1"
                checked={timeFormat === '24h'}
                onChange={() => {
                  setTimeFormat('24h');
                  previewTimeFormat('24h');
                  setOk(false);
                }}
              />
              <div>
                <span className="text-sm font-bold text-slate-800 dark:text-slate-100">24 horas</span>
                <p className="text-xs text-slate-500 dark:text-slate-400">Ex.: 21:30 — formato HH:mm</p>
              </div>
            </label>
            <label className="flex items-start gap-3 cursor-pointer group">
              <input
                type="radio"
                name="tf"
                className="mt-1"
                checked={timeFormat === '12h'}
                onChange={() => {
                  setTimeFormat('12h');
                  previewTimeFormat('12h');
                  setOk(false);
                }}
              />
              <div>
                <span className="text-sm font-bold text-slate-800 dark:text-slate-100">12 horas (AM/PM)</span>
                <p className="text-xs text-slate-500 dark:text-slate-400">Ex.: 9:30 PM</p>
              </div>
            </label>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 p-5 shadow-sm">
          <h3 className="text-[15px] font-bold text-slate-800 dark:text-slate-100 mb-1">Aparência</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Tema da interface (Tailwind <code className="text-[10px]">class=&quot;dark&quot;</code> no documento).</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => {
                setThemeLocal('light');
                setOk(false);
              }}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all min-h-[120px] justify-center ${
                themeLocal === 'light'
                  ? 'border-emerald-500 ring-2 ring-emerald-200/80 shadow-md'
                  : 'border-slate-200 dark:border-slate-600 hover:border-slate-300'
              } bg-white`}
            >
              <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center">
                <Sun className="w-7 h-7 text-amber-500" />
              </div>
              <span className="text-sm font-bold text-slate-800">Claro</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setThemeLocal('dark');
                setOk(false);
              }}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all min-h-[120px] justify-center ${
                themeLocal === 'dark'
                  ? 'border-emerald-500 ring-2 ring-emerald-200/80 shadow-md'
                  : 'border-slate-200 dark:border-slate-600 hover:border-slate-300'
              } bg-slate-900`}
            >
              <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center ring-1 ring-slate-600">
                <Moon className="w-7 h-7 text-indigo-300" />
              </div>
              <span className="text-sm font-bold text-slate-100">Escuro</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setThemeLocal('system');
                setOk(false);
              }}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all min-h-[120px] justify-center ${
                themeLocal === 'system'
                  ? 'border-emerald-500 ring-2 ring-emerald-200/80 shadow-md'
                  : 'border-slate-200 dark:border-slate-600 hover:border-slate-300'
              } bg-gradient-to-br from-white via-slate-100 to-slate-300 dark:from-slate-800 dark:via-slate-900 dark:to-slate-950`}
            >
              <div className="w-12 h-12 rounded-lg overflow-hidden flex border border-slate-200 dark:border-slate-600">
                <span className="flex-1 bg-white flex items-center justify-center">
                  <Sun className="w-4 h-4 text-amber-500" />
                </span>
                <span className="flex-1 bg-slate-800 flex items-center justify-center">
                  <Moon className="w-4 h-4 text-indigo-300" />
                </span>
              </div>
              <Monitor className="w-5 h-5 text-slate-600 dark:text-slate-300 -mt-1" />
              <span className="text-sm font-bold text-slate-800 dark:text-slate-100 text-center leading-tight">
                Sistema
              </span>
            </button>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 p-5 shadow-sm">
          <h3 className="text-[15px] font-bold text-slate-800 dark:text-slate-100 mb-2">Idioma</h3>
          <select
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value);
              setOk(false);
            }}
            className="w-full max-w-xs h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 text-sm"
          >
            <option value="pt-BR">Português (Brasil)</option>
            <option value="en-US">English (US)</option>
            <option value="es">Español</option>
          </select>
        </section>

        <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-600 bg-slate-50/80 dark:bg-slate-800/40 px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
          <span className="font-bold text-slate-700 dark:text-slate-200">Prévia:</span> agora é{' '}
          <span className="font-mono tabular-nums">{previewNow}</span>
        </div>
      </div>

      <div className="mt-10 flex justify-center border-t border-slate-200 dark:border-slate-700 pt-8">
        <button
          type="button"
          disabled={saving || !dirty}
          onClick={() => void onSave()}
          className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-lg px-12 py-3 shadow-lg transition-all transform active:scale-95"
        >
          {saving ? 'Salvando…' : 'Salvar Alterações'}
        </button>
      </div>
    </div>
  );
}
