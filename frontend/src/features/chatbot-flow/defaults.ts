import type { ActionId, BlockType, BotNodeData } from './types';
import { ACTION_REGISTRY, defaultSettingsForAction } from './registry';

export function getBlockDefaults(blockType: BlockType, label?: string): BotNodeData {
  return getBlockDefaultsFromAction(
    blockType === 'start'
      ? 'start'
      : blockType === 'send_message'
        ? 'send_template'
        : blockType === 'transfer_service'
          ? 'transfer_chat'
          : blockType === 'close_service'
            ? 'close_chat'
            : blockType === 'wait_seconds'
              ? 'delay_seconds'
              : blockType === 'conditional'
                ? 'conditional_logic'
                : blockType === 'ask_question'
                  ? 'ask_question'
                  : blockType === 'send_menu'
                    ? 'send_menu'
                    : 'send_template',
    label,
  );
}

export function getBlockDefaultsFromAction(actionId: ActionId, label?: string): BotNodeData {
  if (actionId === 'start') {
    return {
      label: 'Início',
      blockType: 'start',
      actionId: 'start',
      settings: {},
      startWaitLimitSeconds: null,
      startToleranceSeconds: 0,
      startResponseSendDelaySeconds: 1,
      startMaxInactivitySeconds: 5 * 60,
      startResponseSendDelayEnabled: true,
      startMaxInactivityEnabled: true,
    };
  }

  const meta = ACTION_REGISTRY[actionId];
  const blockType: BlockType = meta?.blockType ?? 'send_message';
  const baseLabel = label || meta?.label || 'Bloco';
  const settings = defaultSettingsForAction(actionId);

  switch (blockType) {
    case 'send_message':
      return {
        label: baseLabel,
        blockType: 'send_message',
        actionId,
        settings,
        message: 'Olá! Em que posso te ajudar?',
        items: [
          {
            id: `item-${Date.now()}`,
            type: 'send_message',
            label: baseLabel,
            message: 'Olá! Em que posso te ajudar?',
          },
        ],
      };
    case 'ask_question':
      return {
        label: baseLabel,
        blockType: 'ask_question',
        actionId,
        settings,
        message: 'Qual opção deseja?',
      };
    case 'send_menu':
      return {
        label: baseLabel,
        blockType: 'send_menu',
        actionId,
        settings: {
          ...settings,
          menuKind: settings.menuKind ?? 'list',
          menuOptions: settings.menuOptions ?? ['Opção 1', 'Opção 2', 'Opção 3'],
        },
        message: 'Qual setor você quer falar?\nOpção 1\nOpção 2\nOpção 3',
      };
    case 'wait_seconds':
      if (actionId === 'wait_message') {
        return {
          label: baseLabel,
          blockType: 'wait_seconds',
          actionId: 'wait_message',
          settings: {
            ...settings,
            waitTimeoutSeconds: settings.waitTimeoutSeconds ?? 300,
          },
        };
      }
      return {
        label: baseLabel,
        blockType: 'wait_seconds',
        actionId: 'delay_seconds',
        settings,
        waitSeconds: settings.delaySeconds ?? 5,
      };
    case 'conditional':
      return {
        label: baseLabel,
        blockType: 'conditional',
        actionId,
        settings,
        conditionText: actionId === 'conditional_logic' ? 'Se mensagem contém "preço"' : undefined,
      };
    case 'transfer_service':
      return {
        label: baseLabel,
        blockType: 'transfer_service',
        actionId,
        settings,
      };
    case 'close_service':
      return {
        label: baseLabel,
        blockType: 'close_service',
        actionId,
        settings,
      };
    default:
      return {
        label: baseLabel,
        blockType: 'send_message',
        actionId,
        settings,
      };
  }
}
