import {
  Sparkles,
  Bot,
  MessageSquare,
  MessageCircleQuestion,
  List,
  Repeat2,
  Tag,
  ArrowRightLeft,
  CheckCheck,
  Clock3,
  GitBranch,
  Webhook,
  SlidersHorizontal,
  Shuffle,
  LayoutGrid,
  FileEdit,
  type LucideIcon,
} from 'lucide-react';
import type { ActionId, BlockType, BotNodeData, CatalogSection, FlowCategory, FlowNodeSettings } from './types';
import { parseMenuPreview } from './menu-utils';

export const CATEGORY_ORDER: FlowCategory[] = [
  'MENSAGENS',
  'CONTATO',
  'ATENDIMENTO',
  'CRM',
  'TEMPO',
  'FLUXO',
  'AVANÇADO',
];

/** Header do nó: rosa mensagens, ciano contato, âmbar atendimento, amarelo CRM, fúcsia tempo, roxo fluxo, slate avançado */
export const CATEGORY_THEME: Record<
  FlowCategory,
  { headerBg: string; headerText: string; iconWrap: string; iconText: string; borderAccent: string }
> = {
  MENSAGENS: {
    headerBg: 'bg-gradient-to-r from-pink-500 to-rose-500',
    headerText: 'text-white',
    iconWrap: 'bg-white/20',
    iconText: 'text-white',
    borderAccent: 'border-pink-300',
  },
  CONTATO: {
    headerBg: 'bg-gradient-to-r from-sky-500 to-cyan-600',
    headerText: 'text-white',
    iconWrap: 'bg-white/20',
    iconText: 'text-white',
    borderAccent: 'border-sky-300',
  },
  ATENDIMENTO: {
    headerBg: 'bg-gradient-to-r from-amber-400 to-orange-500',
    headerText: 'text-white',
    iconWrap: 'bg-white/20',
    iconText: 'text-white',
    borderAccent: 'border-amber-300',
  },
  CRM: {
    headerBg: 'bg-gradient-to-r from-amber-500 to-yellow-500',
    headerText: 'text-slate-900',
    iconWrap: 'bg-white/40',
    iconText: 'text-slate-900',
    borderAccent: 'border-amber-400',
  },
  TEMPO: {
    headerBg: 'bg-gradient-to-r from-fuchsia-500 to-purple-600',
    headerText: 'text-white',
    iconWrap: 'bg-white/20',
    iconText: 'text-white',
    borderAccent: 'border-fuchsia-300',
  },
  FLUXO: {
    headerBg: 'bg-gradient-to-r from-violet-600 to-indigo-700',
    headerText: 'text-white',
    iconWrap: 'bg-white/20',
    iconText: 'text-white',
    borderAccent: 'border-violet-300',
  },
  AVANÇADO: {
    headerBg: 'bg-gradient-to-r from-slate-600 to-slate-800',
    headerText: 'text-white',
    iconWrap: 'bg-white/15',
    iconText: 'text-white',
    borderAccent: 'border-slate-400',
  },
};

export type ActionMeta = {
  actionId: ActionId;
  category: FlowCategory;
  label: string;
  icon: LucideIcon;
  blockType: BlockType;
};

/** Registry canônico: actionId → categoria, rótulo e ícone. */
export const ACTION_REGISTRY: Partial<Record<ActionId, ActionMeta>> = {
  send_template: {
    actionId: 'send_template',
    category: 'MENSAGENS',
    label: 'Enviar modelo de mensagem',
    icon: MessageSquare,
    blockType: 'send_message',
  },
  ask_question: {
    actionId: 'ask_question',
    category: 'MENSAGENS',
    label: 'Enviar pergunta',
    icon: MessageCircleQuestion,
    blockType: 'ask_question',
  },
  dynamic_question: {
    actionId: 'dynamic_question',
    category: 'MENSAGENS',
    label: 'Enviar pergunta dinâmica',
    icon: MessageCircleQuestion,
    blockType: 'ask_question',
  },
  send_menu: {
    actionId: 'send_menu',
    category: 'MENSAGENS',
    label: 'Enviar menu',
    icon: List,
    blockType: 'send_menu',
  },
  sequence_update: {
    actionId: 'sequence_update',
    category: 'CONTATO',
    label: 'Atualizar sequência',
    icon: Repeat2,
    blockType: 'conditional',
  },
  tags_update: {
    actionId: 'tags_update',
    category: 'CONTATO',
    label: 'Atualizar etiquetas',
    icon: Tag,
    blockType: 'conditional',
  },
  transfer_chat: {
    actionId: 'transfer_chat',
    category: 'ATENDIMENTO',
    label: 'Transferir atendimento',
    icon: ArrowRightLeft,
    blockType: 'transfer_service',
  },
  close_chat: {
    actionId: 'close_chat',
    category: 'ATENDIMENTO',
    label: 'Concluir atendimento',
    icon: CheckCheck,
    blockType: 'close_service',
  },
  create_card: {
    actionId: 'create_card',
    category: 'CRM',
    label: 'Criar card',
    icon: LayoutGrid,
    blockType: 'conditional',
  },
  move_card: {
    actionId: 'move_card',
    category: 'CRM',
    label: 'Mover card',
    icon: Shuffle,
    blockType: 'conditional',
  },
  update_card_fields: {
    actionId: 'update_card_fields',
    category: 'CRM',
    label: 'Alterar campos do card',
    icon: FileEdit,
    blockType: 'conditional',
  },
  wait_message: {
    actionId: 'wait_message',
    category: 'TEMPO',
    label: 'Aguardar mensagens do contato',
    icon: Clock3,
    blockType: 'wait_seconds',
  },
  delay_seconds: {
    actionId: 'delay_seconds',
    category: 'TEMPO',
    label: 'Esperar alguns segundos',
    icon: Clock3,
    blockType: 'wait_seconds',
  },
  conditional_logic: {
    actionId: 'conditional_logic',
    category: 'FLUXO',
    label: 'Condicional (IF / ELSE)',
    icon: GitBranch,
    blockType: 'conditional',
  },
  redirect_chatbot: {
    actionId: 'redirect_chatbot',
    category: 'FLUXO',
    label: 'Redirecionar chatbot',
    icon: Bot,
    blockType: 'conditional',
  },
  modify_metadata: {
    actionId: 'modify_metadata',
    category: 'AVANÇADO',
    label: 'Modificar metadados',
    icon: SlidersHorizontal,
    blockType: 'conditional',
  },
  send_webhook: {
    actionId: 'send_webhook',
    category: 'AVANÇADO',
    label: 'Enviar webhook',
    icon: Webhook,
    blockType: 'conditional',
  },
};

export function resolveActionId(data: BotNodeData): ActionId {
  if (data.actionId) return data.actionId;
  switch (data.blockType) {
    case 'send_message':
      return 'send_template';
    case 'transfer_service':
      return 'transfer_chat';
    case 'close_service':
      return 'close_chat';
    case 'wait_seconds':
      return 'delay_seconds';
    case 'conditional':
      return 'conditional_logic';
    case 'ask_question':
      return 'ask_question';
    case 'send_menu':
      return 'send_menu';
    case 'start':
      return 'start';
    default:
      return 'send_template';
  }
}

export function getCategoryForAction(data: BotNodeData): FlowCategory {
  const id = resolveActionId(data);
  if (id === 'start') return 'FLUXO';
  const meta = ACTION_REGISTRY[id];
  return meta?.category ?? 'MENSAGENS';
}

export function getActionMeta(data: BotNodeData): ActionMeta | null {
  const id = resolveActionId(data);
  if (id === 'start') return null;
  return ACTION_REGISTRY[id] ?? null;
}

/** Opções de menu para handles: settings.menuOptions ou parse da mensagem legada. */
export function getMenuOptionsForHandles(data: BotNodeData): string[] {
  const s = data.settings?.menuOptions;
  if (Array.isArray(s) && s.length > 0) {
    return s.map((x) => String(x).trim()).filter(Boolean);
  }
  const parsed = parseMenuPreview(data.message);
  return parsed.options.length ? parsed.options : ['Opção 1', 'Opção 2', 'Opção 3'];
}

export const ACTION_CATALOG: CatalogSection[] = [
  {
    section: 'IA — Blocos independentes',
    items: [
      {
        actionId: 'send_template',
        label: 'Adicionar Supervisor IA',
        icon: Sparkles,
        iconBgClass: 'bg-violet-100',
        iconClass: 'text-violet-600',
      },
      {
        actionId: 'ask_question',
        label: 'Adicionar Agente IA',
        icon: Bot,
        iconBgClass: 'bg-indigo-100',
        iconClass: 'text-indigo-600',
      },
    ],
  },
  {
    section: 'MENSAGENS',
    items: [
      {
        actionId: 'send_template',
        label: 'Enviar mensagem',
        icon: MessageSquare,
        iconBgClass: 'bg-pink-100',
        iconClass: 'text-pink-600',
      },
      {
        actionId: 'send_template',
        label: 'Enviar modelo de mensagem',
        icon: MessageSquare,
        iconBgClass: 'bg-pink-100',
        iconClass: 'text-pink-600',
      },
      {
        actionId: 'ask_question',
        label: 'Enviar pergunta',
        icon: MessageCircleQuestion,
        iconBgClass: 'bg-pink-100',
        iconClass: 'text-pink-600',
      },
      {
        actionId: 'dynamic_question',
        label: 'Enviar pergunta dinâmica',
        icon: MessageCircleQuestion,
        badge: 'NOVO',
        iconBgClass: 'bg-pink-100',
        iconClass: 'text-pink-600',
      },
      {
        actionId: 'send_menu',
        label: 'Enviar menu',
        icon: List,
        iconBgClass: 'bg-pink-100',
        iconClass: 'text-pink-600',
      },
    ],
  },
  {
    section: 'CONTATO',
    items: [
      {
        actionId: 'sequence_update',
        label: 'Adicionar/remover da sequência',
        icon: Repeat2,
        iconBgClass: 'bg-cyan-100',
        iconClass: 'text-cyan-600',
      },
      {
        actionId: 'tags_update',
        label: 'Adicionar/remover etiquetas do contato',
        icon: Tag,
        iconBgClass: 'bg-amber-100',
        iconClass: 'text-amber-600',
      },
    ],
  },
  {
    section: 'ATENDIMENTO',
    items: [
      {
        actionId: 'transfer_chat',
        label: 'Transferir atendimento',
        icon: ArrowRightLeft,
        iconBgClass: 'bg-yellow-100',
        iconClass: 'text-yellow-700',
      },
      {
        actionId: 'close_chat',
        label: 'Concluir atendimento',
        icon: CheckCheck,
        iconBgClass: 'bg-yellow-100',
        iconClass: 'text-yellow-700',
      },
    ],
  },
  {
    section: 'CRM',
    items: [
      {
        actionId: 'create_card',
        label: 'Criar card',
        icon: List,
        iconBgClass: 'bg-amber-100',
        iconClass: 'text-amber-700',
      },
      {
        actionId: 'move_card',
        label: 'Mover card',
        icon: List,
        iconBgClass: 'bg-amber-100',
        iconClass: 'text-amber-700',
      },
      {
        actionId: 'update_card_fields',
        label: 'Alterar campos do card',
        icon: List,
        iconBgClass: 'bg-amber-100',
        iconClass: 'text-amber-700',
      },
    ],
  },
  {
    section: 'TEMPO',
    items: [
      {
        actionId: 'wait_message',
        label: 'Aguardar mensagens do contato',
        icon: Clock3,
        iconBgClass: 'bg-fuchsia-100',
        iconClass: 'text-fuchsia-600',
      },
      {
        actionId: 'delay_seconds',
        label: 'Esperar alguns segundos',
        icon: Clock3,
        iconBgClass: 'bg-fuchsia-100',
        iconClass: 'text-fuchsia-600',
      },
    ],
  },
  {
    section: 'FLUXO',
    items: [
      {
        actionId: 'conditional_logic',
        label: 'Enviar condicional',
        icon: GitBranch,
        iconBgClass: 'bg-violet-100',
        iconClass: 'text-violet-600',
      },
      {
        actionId: 'redirect_chatbot',
        label: 'Redirecionar chatbot',
        icon: Bot,
        iconBgClass: 'bg-violet-100',
        iconClass: 'text-violet-600',
      },
    ],
  },
  {
    section: 'AVANÇADO',
    items: [
      {
        actionId: 'modify_metadata',
        label: 'Modificar metadados',
        icon: SlidersHorizontal,
        iconBgClass: 'bg-slate-200',
        iconClass: 'text-slate-700',
      },
      {
        actionId: 'send_webhook',
        label: 'Enviar webhook',
        icon: Webhook,
        iconBgClass: 'bg-slate-200',
        iconClass: 'text-slate-700',
      },
    ],
  },
];

export function defaultSettingsForAction(actionId: ActionId): FlowNodeSettings {
  switch (actionId) {
    case 'send_menu':
      return {
        menuKind: 'list',
        menuOptions: ['Opção 1', 'Opção 2', 'Opção 3'],
      };
    case 'conditional_logic':
      return {
        branches: [
          { id: 'true', label: 'SIM' },
          { id: 'false', label: 'NÃO' },
        ],
      };
    case 'send_webhook':
      return {
        webhookUrl: 'https://',
        webhookMethod: 'POST',
        webhookJsonMapping: '{\n  "phone": "{{contact.phone}}"\n}',
      };
    case 'move_card':
      return { targetKanbanColumn: 'in_progress' };
    case 'delay_seconds':
    case 'wait_seconds':
      return { delaySeconds: 5 };
    case 'wait_message':
      return { waitTimeoutSeconds: 300 };
    default:
      return {};
  }
}
