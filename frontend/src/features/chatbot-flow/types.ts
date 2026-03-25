import type { LucideIcon } from 'lucide-react';

/** Categorias do construtor (cores de header / agrupamento). */
export type FlowCategory =
  | 'MENSAGENS'
  | 'CONTATO'
  | 'ATENDIMENTO'
  | 'CRM'
  | 'TEMPO'
  | 'FLUXO'
  | 'AVANÇADO';

/**
 * IDs canônicos de ação (registry).
 * Inclui aliases legados usados em fluxos antigos (send_message, conditional…).
 */
export type ActionId =
  | 'start'
  | 'send_template'
  | 'ask_question'
  | 'dynamic_question'
  | 'send_menu'
  | 'sequence_update'
  | 'tags_update'
  | 'transfer_chat'
  | 'close_chat'
  | 'create_card'
  | 'move_card'
  | 'update_card_fields'
  | 'wait_message'
  | 'delay_seconds'
  | 'conditional_logic'
  | 'redirect_chatbot'
  | 'modify_metadata'
  | 'send_webhook'
  /** @deprecated migrar para send_template */
  | 'send_message'
  /** @deprecated migrar para conditional_logic */
  | 'conditional'
  /** @deprecated migrar para transfer_chat */
  | 'transfer_service'
  /** @deprecated migrar para close_chat */
  | 'close_service'
  /** @deprecated migrar para delay_seconds */
  | 'wait_seconds';

export type BlockType =
  | 'start'
  | 'send_message'
  | 'ask_question'
  | 'send_menu'
  | 'transfer_service'
  | 'close_service'
  | 'wait_seconds'
  | 'conditional';

export type MenuKind = 'buttons' | 'list' | 'numeric';

/** Estado future-proof por nó — persistido em flow JSON. */
export type FlowNodeSettings = {
  menuKind?: MenuKind;
  /** Opções do menu (texto); usado para handles dinâmicos em send_menu */
  menuOptions?: string[];
  /** conditional_logic: ramos extras além de IF/ELSE */
  branches?: Array<{ id: string; label: string }>;
  /** move_card */
  targetKanbanColumn?: string;
  /** create_card / update */
  boardHint?: string;
  /** wait_message */
  waitTimeoutSeconds?: number;
  /** delay_seconds */
  delaySeconds?: number;
  /** send_webhook */
  webhookUrl?: string;
  webhookMethod?: 'GET' | 'POST';
  webhookJsonMapping?: string;
  /** modify_metadata */
  metadataPatchJson?: string;
  /** redirect_chatbot */
  targetChatbotId?: string;
  /** sequence_update */
  sequenceId?: string;
  sequenceAction?: 'add' | 'remove';
  /** tags_update */
  tags?: string[];
  tagsAction?: 'add' | 'remove';
  [key: string]: unknown;
};

export type BotActionItem = {
  id: string;
  type: BlockType;
  label: string;
  message?: string;
  contentType?: 'text' | 'image' | 'video' | 'audio' | 'document';
  /** Ação canônica do registry (itens internos do grupo). */
  actionId?: ActionId;
  settings?: FlowNodeSettings;
  waitSeconds?: number;
  conditionText?: string;
};

export type BotNodeData = {
  label: string;
  blockType: BlockType;
  /** ID canônico da ação (registry); opcional em fluxos legados. */
  actionId?: ActionId;
  /** Configurações específicas da ação — não quebrar: merge com payload salvo. */
  settings?: FlowNodeSettings;
  message?: string;
  items?: BotActionItem[];
  waitSeconds?: number;
  conditionText?: string;
  selected?: boolean;
  onChange?: (id: string, patch: Partial<BotNodeData>) => void;
  onPatchSettings?: (id: string, patch: FlowNodeSettings) => void;
  onUpdateItem?: (nodeId: string, itemId: string, patch: Partial<BotActionItem>) => void;
  onOpenMessageEditor?: (nodeId: string, itemId: string) => void;
  selectedItemId?: string | null;
  onAddAction?: (sourceId: string, actionId: ActionId, label: string) => void;
  onReorderItems?: (nodeId: string, activeItemId: string, overItemId: string) => void;
  onOpenActions?: (sourceId: string) => void;
  onQuickAdd?: (sourceId: string) => void;
  onDeleteAction?: (nodeId: string) => void;
  onDuplicateAction?: (nodeId: string) => void;
  startWaitLimitSeconds?: number | null;
  startToleranceSeconds?: number;
  startResponseSendDelaySeconds?: number;
  startMaxInactivitySeconds?: number;
  startResponseSendDelayEnabled?: boolean;
  startMaxInactivityEnabled?: boolean;
  onOpenStartSettings?: (nodeId: string) => void;
};

export type CatalogItem = {
  actionId: ActionId;
  label: string;
  icon: LucideIcon;
  badge?: string;
  iconBgClass: string;
  iconClass: string;
};

export type CatalogSection = {
  section: string;
  items: CatalogItem[];
};
