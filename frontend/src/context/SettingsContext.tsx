import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { API_URL, authHeaders, notifySessionExpired } from '../config';

export type TimeFormatSetting = '12h' | '24h';
export type ThemeSetting = 'light' | 'dark' | 'system';

/** Exibição de data na UI (inputs e listas); padrão Brasil. */
export type DateFormatSetting = 'DD/MM/YYYY' | 'MM/DD/YYYY';

export type GeneralSettingsState = {
  timeFormat: TimeFormatSetting;
  /** Formato de data para campos (ex.: agendamento). */
  dateFormat: DateFormatSetting;
  timezone: string;
  theme: ThemeSetting;
  language: string;
};

const DEFAULT_SETTINGS: GeneralSettingsState = {
  timeFormat: '24h',
  dateFormat: 'DD/MM/YYYY',
  timezone: 'America/Sao_Paulo',
  theme: 'system',
  language: 'pt-BR',
};

type SettingsContextValue = {
  settings: GeneralSettingsState;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  /** Atualiza no servidor e aplica tema localmente. */
  updateSettings: (patch: Partial<GeneralSettingsState>) => Promise<void>;
  setTheme: (mode: ThemeSetting) => Promise<void>;
  /** Aplica tema no &lt;html&gt; sem salvar (pré-visualização na página de ajustes). Persiste preferência em localStorage. */
  previewTheme: (mode: ThemeSetting) => void;
  /** Atualiza só o formato de hora no estado (pré-visualização imediata em todo o app). */
  previewTimeFormat: (tf: TimeFormatSetting) => void;
  /** Hora no fuso e formato escolhidos (ex.: 21:30 ou 09:30 PM). */
  formatTime: (input: Date | string | number, options?: Intl.DateTimeFormatOptions) => string;
  /** Alias de {@link formatTime} — use em toda UI que exibe hora (chat, listas, agendamento). */
  formatAppTime: (input: Date | string | number, options?: Intl.DateTimeFormatOptions) => string;
  /** Data e hora completas no fuso da empresa. */
  formatDateTime: (input: Date | string | number, options?: Intl.DateTimeFormatOptions) => string;
  /** Alias de {@link formatDateTime} para consistência com o formato global. */
  formatAppDateTime: (input: Date | string | number, options?: Intl.DateTimeFormatOptions) => string;
  /** Apenas data (calendário) no locale. */
  formatDate: (input: Date | string | number) => string;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

const STORAGE_KEY = 'neozap-theme';

function resolveEffectiveTheme(theme: ThemeSetting): 'light' | 'dark' {
  if (theme === 'light') return 'light';
  if (theme === 'dark') return 'dark';
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

/** Aplica modo escuro no &lt;html&gt; (Tailwind `dark`). */
function applyDomTheme(effective: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (effective === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.dataset.theme = effective;
}

function persistThemePreference(mode: ThemeSetting) {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    /* ignore */
  }
}

/** Mensagem clara quando o proxy (Vite) não alcança o Nest — típico 502 com backend parado. */
function friendlyApiError(status: number, body: string): string {
  const trimmed = body.trim();
  if (status === 401) {
    return 'Sessão expirada ou token inválido. Faça login novamente.';
  }
  if (status === 403) {
    return 'Você não tem permissão para esta ação.';
  }
  if (status === 502 || status === 503 || status === 504) {
    return (
      'Servidor indisponível (502). Inicie o backend Nest na porta 3000 (na pasta backend: npm run start:dev). ' +
      'O Vite encaminha /api para http://127.0.0.1:3000 — confira VITE_PROXY_TARGET no .env do front.'
    );
  }
  if (trimmed.startsWith('{')) {
    try {
      const j = JSON.parse(trimmed) as { message?: string | string[]; statusCode?: number };
      if (Array.isArray(j.message)) return j.message.join(', ');
      if (typeof j.message === 'string' && j.message.trim()) return j.message;
    } catch {
      /* ignore */
    }
  }
  return trimmed || `Erro HTTP ${status}`;
}

function friendlyNetworkError(e: unknown): string {
  if (e instanceof TypeError && /fetch|network|failed/i.test(String(e.message))) {
    return (
      'Sem conexão com a API. Verifique se o backend está rodando (porta 3000) e se o proxy /api do Vite está ativo.'
    );
  }
  return e instanceof Error ? e.message : 'Falha na requisição';
}

/** Antes do primeiro paint / API: evita flash errado de tema após F5. */
function bootstrapThemeFromStorage() {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') {
      applyDomTheme(resolveEffectiveTheme(raw));
    }
  } catch {
    /* ignore */
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<GeneralSettingsState>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    bootstrapThemeFromStorage();
  }, []);

  const reload = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(`${API_URL}/settings/general`, { headers: authHeaders(false) });
      if (!res.ok) {
        if (res.status === 401) {
          setSettings(DEFAULT_SETTINGS);
          /** Sem token na tela de login, o guard devolve 401 — não é “sessão expirada”. */
          try {
            const hasToken =
              typeof localStorage !== 'undefined' && !!localStorage.getItem('token');
            if (hasToken) {
              setError('Sessão expirada. Redirecionando para o login…');
              notifySessionExpired();
            }
          } catch {
            /* ignore */
          }
          return;
        }
        const errBody = await res.text().catch(() => '');
        throw new Error(friendlyApiError(res.status, errBody));
      }
      const data = (await res.json()) as Partial<GeneralSettingsState>;
      const next: GeneralSettingsState = {
        timeFormat: data.timeFormat === '12h' ? '12h' : '24h',
        dateFormat:
          data.dateFormat === 'MM/DD/YYYY' || data.dateFormat === 'DD/MM/YYYY'
            ? data.dateFormat
            : DEFAULT_SETTINGS.dateFormat,
        timezone: String(data.timezone || DEFAULT_SETTINGS.timezone),
        theme:
          data.theme === 'light' || data.theme === 'dark' || data.theme === 'system'
            ? data.theme
            : 'system',
        language: String(data.language || DEFAULT_SETTINGS.language),
      };
      setSettings(next);
      persistThemePreference(next.theme);
      applyDomTheme(resolveEffectiveTheme(next.theme));
    } catch (e) {
      setError(friendlyNetworkError(e));
      applyDomTheme(resolveEffectiveTheme('system'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Recarrega após login (token passa a existir). */
  useEffect(() => {
    const onToken = () => void reload();
    window.addEventListener('neozap-token-changed', onToken);
    return () => window.removeEventListener('neozap-token-changed', onToken);
  }, [reload]);

  /** Sincroniza tema “system” com prefers-color-scheme. */
  useEffect(() => {
    if (settings.theme !== 'system' || typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyDomTheme(resolveEffectiveTheme('system'));
    mq.addEventListener('change', onChange);
    applyDomTheme(resolveEffectiveTheme('system'));
    return () => mq.removeEventListener('change', onChange);
  }, [settings.theme]);

  const updateSettings = useCallback(
    async (patch: Partial<GeneralSettingsState>) => {
      setError(null);
      try {
        const res = await fetch(`${API_URL}/settings/general`, {
          method: 'PUT',
          headers: authHeaders(),
          body: JSON.stringify(patch),
        });
        if (!res.ok) {
          if (res.status === 401) {
            notifySessionExpired();
          }
          const t = await res.text().catch(() => '');
          throw new Error(friendlyApiError(res.status, t));
        }
        const data = (await res.json()) as Partial<GeneralSettingsState>;
        setSettings((prev) => ({
          ...prev,
          timeFormat:
            data.timeFormat === '12h' ? '12h' : data.timeFormat === '24h' ? '24h' : prev.timeFormat,
          dateFormat:
            data.dateFormat === 'MM/DD/YYYY' || data.dateFormat === 'DD/MM/YYYY'
              ? data.dateFormat
              : patch.dateFormat === 'MM/DD/YYYY' || patch.dateFormat === 'DD/MM/YYYY'
                ? patch.dateFormat
                : prev.dateFormat,
          timezone: data.timezone ?? prev.timezone,
          theme:
            data.theme === 'light' || data.theme === 'dark' || data.theme === 'system'
              ? data.theme
              : prev.theme,
          language: data.language ?? prev.language,
        }));
        if (data.theme === 'light' || data.theme === 'dark' || data.theme === 'system') {
          persistThemePreference(data.theme);
          applyDomTheme(resolveEffectiveTheme(data.theme));
        }
      } catch (e: unknown) {
        if (
          e instanceof Error &&
          (e.message.includes('Servidor indisponível') || e.message.includes('Sem conexão'))
        ) {
          throw e;
        }
        throw new Error(friendlyNetworkError(e));
      }
    },
    [],
  );

  const setTheme = useCallback(
    async (mode: ThemeSetting) => {
      await updateSettings({ theme: mode });
    },
    [updateSettings],
  );

  const previewTheme = useCallback((mode: ThemeSetting) => {
    persistThemePreference(mode);
    if (mode === 'system' && typeof window !== 'undefined') {
      const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      applyDomTheme(dark ? 'dark' : 'light');
    } else if (mode === 'dark') {
      applyDomTheme('dark');
    } else {
      applyDomTheme('light');
    }
  }, []);

  const previewTimeFormat = useCallback((tf: TimeFormatSetting) => {
    setSettings((prev) => ({ ...prev, timeFormat: tf }));
  }, []);

  const formatTime = useCallback(
    (input: Date | string | number, extra?: Intl.DateTimeFormatOptions) => {
      const d = input instanceof Date ? input : new Date(input);
      if (Number.isNaN(d.getTime())) return '—';
      const hour12 = settings.timeFormat === '12h';
      return new Intl.DateTimeFormat(settings.language || 'pt-BR', {
        timeZone: settings.timezone,
        hour: '2-digit',
        minute: '2-digit',
        hour12,
        ...extra,
      }).format(d);
    },
    [settings.timeFormat, settings.timezone, settings.language],
  );

  const formatAppTime = formatTime;

  const formatDateTime = useCallback(
    (input: Date | string | number, extra?: Intl.DateTimeFormatOptions) => {
      const d = input instanceof Date ? input : new Date(input);
      if (Number.isNaN(d.getTime())) return '—';
      const hour12 = settings.timeFormat === '12h';
      return new Intl.DateTimeFormat(settings.language || 'pt-BR', {
        timeZone: settings.timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12,
        ...extra,
      }).format(d);
    },
    [settings.timeFormat, settings.timezone, settings.language],
  );

  const formatAppDateTime = formatDateTime;

  const formatDate = useCallback(
    (input: Date | string | number) => {
      const d = input instanceof Date ? input : new Date(input);
      if (Number.isNaN(d.getTime())) return '—';
      return new Intl.DateTimeFormat(settings.language || 'pt-BR', {
        timeZone: settings.timezone,
        dateStyle: 'short',
      }).format(d);
    },
    [settings.timezone, settings.language],
  );

  const value = useMemo(
    () => ({
      settings,
      loading,
      error,
      reload,
      updateSettings,
      setTheme,
      previewTheme,
      previewTimeFormat,
      formatTime,
      formatAppTime,
      formatDateTime,
      formatAppDateTime,
      formatDate,
    }),
    [
      settings,
      loading,
      error,
      reload,
      updateSettings,
      setTheme,
      previewTheme,
      previewTimeFormat,
      formatTime,
      formatAppTime,
      formatDateTime,
      formatAppDateTime,
      formatDate,
    ],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}

/** Versão opcional (fora do provider não quebra). */
export function useSettingsOptional() {
  return useContext(SettingsContext);
}

/** Alias: fonte única de verdade das preferências globais (Configurações Gerais). */
export { SettingsContext as GeneralSettingsContext, useSettings as useGeneralSettings };
