/**
 * Rotas explícitas da SPA (path ↔ view).
 * A maioria das telas continua só em estado interno; URLs nomeadas entram aqui.
 */

export function normalizeAppPath(pathname: string): string {
  const p = (pathname || '/').replace(/\/+$/, '');
  return p || '/';
}

/** Rota canônica das Configurações Gerais (timezone, formato de hora, tema). */
export const PATH_SETTINGS_GENERAL = '/settings/general' as const;

export type AppView =
  | 'kanban'
  | 'chat'
  | 'connections'
  | 'integrations'
  | 'panels'
  | 'contacts'
  | 'reports'
  | 'report_atendimentos'
  | 'chatbots'
  | 'whatsmiau'
  | 'users'
  | 'teams'
  | 'templates'
  | 'templates_edit'
  | 'settings_profile'
  | 'settings_company'
  | 'settings_general'
  | 'campaigns'
  | 'campaign_new'
  | 'sequences'
  | 'csat'
  | 'telegram_config'
  | 'shopee_config'
  | 'channels';

/** Retorna a view associada à URL, ou `null` se não houver rota explícita. */
export function viewFromPathname(pathname: string): AppView | null {
  const p = normalizeAppPath(pathname);
  if (p === PATH_SETTINGS_GENERAL) return 'settings_general';
  return null;
}

export function isSettingsGeneralPath(pathname: string): boolean {
  return normalizeAppPath(pathname) === PATH_SETTINGS_GENERAL;
}
