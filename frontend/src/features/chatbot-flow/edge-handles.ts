import type { Edge } from '@xyflow/react';
import type { BotFlowNode } from './flow-types';
import { getMenuOptionsForHandles } from './registry';

export function pickSourceHandleForNewEdge(sourceNode: BotFlowNode, edges: Edge[]): string | undefined {
  const data = sourceNode.data;
  if (data.blockType === 'start') {
    return 'start-out';
  }
  const usesIfElse =
    data.actionId === 'conditional_logic' ||
    (!data.actionId && data.blockType === 'conditional');

  if (usesIfElse) {
    const outgoing = edges.filter((e) => e.source === sourceNode.id);
    const used = new Set(outgoing.map((e) => e.sourceHandle || 'default'));
    if (!used.has('true')) return 'true';
    if (!used.has('false')) return 'false';
    return 'false';
  }

  const isMenuNode = data.actionId === 'send_menu' || (!data.actionId && data.blockType === 'send_menu');
  if (isMenuNode) {
    const opts = getMenuOptionsForHandles(data);
    for (let i = 0; i < opts.length; i++) {
      const h = `opt-${i}`;
      const taken = edges.some((e) => e.source === sourceNode.id && (e.sourceHandle || '') === h);
      if (!taken) return h;
    }
    return `opt-${Math.max(0, opts.length - 1)}`;
  }

  return undefined;
}
