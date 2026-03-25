import { memo, useState, Fragment, useMemo, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { Handle, Position } from '@xyflow/react';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  defaultAnimateLayoutChanges,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  GripVertical,
  Bot,
  Play,
  MessageSquare,
  MessageCircleQuestion,
  List,
  Clock3,
  GitBranch,
  ArrowRightLeft,
  CheckCheck,
  type LucideIcon,
} from 'lucide-react';
import type { BotActionItem, BlockType, BotNodeData } from './types';
import { parseMenuPreview } from './menu-utils';
import {
  getMenuOptionsForHandles,
} from './registry';

type RobotGroupNodeProps = { id: string; data: BotNodeData };

const MESSAGE_LIKE: Set<BlockType> = new Set(['send_message', 'ask_question', 'send_menu']);

function iconForItemType(type: BlockType): LucideIcon {
  switch (type) {
    case 'ask_question':
      return MessageCircleQuestion;
    case 'send_menu':
      return List;
    case 'wait_seconds':
      return Clock3;
    case 'conditional':
      return GitBranch;
    case 'transfer_service':
      return ArrowRightLeft;
    case 'close_service':
      return CheckCheck;
    case 'send_message':
    default:
      return MessageSquare;
  }
}

const SortableActionItem = memo(
  ({
    item,
    nodeId,
    data,
  }: {
    item: BotActionItem;
    nodeId: string;
    data: BotNodeData;
  }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
      id: item.id,
      animateLayoutChanges: defaultAnimateLayoutChanges,
    });

    /** Chama o sensor do @dnd-kit e só então isola do React Flow (não usar capture — quebrava o sortable). */
    const dragListeners = useMemo(() => {
      const down = (listeners as { onPointerDown?: (e: ReactPointerEvent<HTMLElement>) => void }).onPointerDown;
      return {
        ...listeners,
        onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
          down?.(e);
          e.stopPropagation();
        },
      };
    }, [listeners]);

    const style: CSSProperties = {
      transform: CSS.Transform.toString(transform),
      transition,
      /** Placeholder “fantasma” no slot; o item arrastado sobe em z-index (sem DragOverlay = sem offset no canvas). */
      opacity: isDragging ? 0.38 : 1,
      zIndex: isDragging ? 60 : undefined,
      position: 'relative',
      touchAction: 'none',
    };

    const menuPreview = item.type === 'send_menu' ? parseMenuPreview(item.message) : null;
    const pink = MESSAGE_LIKE.has(item.type);
    const ItemIcon = iconForItemType(item.type);

    const borderClass = isDragging
      ? 'border-indigo-400 shadow-lg shadow-indigo-200/50 ring-2 ring-indigo-200/70'
      : data.selectedItemId === item.id
        ? 'border-indigo-500 ring-2 ring-indigo-200/70'
        : 'border-slate-200/90';

    return (
      <div
        ref={setNodeRef}
        style={style}
        className={`rounded-lg border bg-white p-2 shadow-sm transition-[box-shadow,border-color,opacity] max-w-full cursor-grab active:cursor-grabbing ${borderClass}`}
        {...attributes}
        {...dragListeners}
      >
        <div className="flex items-stretch gap-2 min-w-0">
          <div
            className={`w-9 h-9 mt-0.5 rounded-lg flex items-center justify-center shrink-0 ${
              pink ? 'bg-pink-100' : 'bg-slate-100'
            }`}
          >
            <ItemIcon className={`w-4 h-4 ${pink ? 'text-pink-600' : 'text-slate-600'}`} />
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            <div
              role="button"
              tabIndex={0}
              className="text-left w-full text-[13px] font-semibold text-slate-800 leading-tight hover:text-indigo-700 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                data.onOpenMessageEditor?.(nodeId, item.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  data.onOpenMessageEditor?.(nodeId, item.id);
                }
              }}
            >
              {item.label}
            </div>

            {(item.type === 'send_message' || item.type === 'ask_question' || item.type === 'send_menu') && (
              <textarea
                value={item.message || ''}
                onChange={(e) => data.onUpdateItem?.(nodeId, item.id, { message: e.target.value })}
                onPointerDown={(e) => e.stopPropagation()}
                className="nodrag w-full min-h-[54px] border border-slate-200 rounded-lg px-2 py-2 text-[13px] focus:outline-none focus:border-indigo-500 bg-white cursor-text"
              />
            )}

            {item.type === 'send_menu' && menuPreview && (
              <div className="mt-2 space-y-2">
                <div className="h-9 rounded-md border border-slate-200 bg-slate-50 px-3 flex items-center text-[13px] text-slate-700">
                  {menuPreview.prompt}
                </div>
                {menuPreview.options.map((opt, idx) => (
                  <div
                    key={`${item.id}-opt-${idx}`}
                    className="h-9 rounded-md border border-slate-200 bg-slate-50 px-3 flex items-center text-[13px] text-slate-700"
                  >
                    {opt}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  },
);
SortableActionItem.displayName = 'SortableActionItem';

const RobotGroupNodeInner = memo(({ id, data }: RobotGroupNodeProps) => {
  const [menuOpen, setMenuOpen] = useState(false);

  const usesIfElseHandles =
    data.actionId === 'conditional_logic' ||
    (!data.actionId && data.blockType === 'conditional');
  const isMenuNode = data.actionId === 'send_menu' || (!data.actionId && data.blockType === 'send_menu');
  const menuOptions = isMenuNode ? getMenuOptionsForHandles(data) : [];

  const items: BotActionItem[] = Array.isArray(data.items)
    ? data.items
    : data.blockType !== 'start'
      ? [
          {
            id: `${id}-legacy`,
            type: data.blockType,
            label: data.label,
            message: data.message,
          },
        ]
      : [];

  const sensors = useSensors(
    useSensor(PointerSensor, {
      /** Evita conflito entre clique (abrir editor no título) e arraste para reordenar. */
      activationConstraint: { distance: 8 },
    }),
  );

  return (
    <div
      className={`relative w-[330px] rounded-[12px] border-2 shadow-lg bg-white ${
        data.selected ? 'border-indigo-500 ring-2 ring-indigo-200/60' : 'border-indigo-600'
      }`}
    >
      {/* Entrada + ícone play (referência visual) */}
      <div className="absolute left-0 top-[18px] z-10 pointer-events-none flex items-center" style={{ transform: 'translateX(-50%)' }}>
        <Play className="w-4 h-4 text-indigo-500 fill-indigo-50 drop-shadow-sm" strokeWidth={2.2} />
      </div>
      <Handle
        id="action-in"
        type="target"
        position={Position.Left}
        style={{ top: 22 }}
        className="!w-5 !h-5 !bg-white !border-2 !border-indigo-500 !rounded-full !shadow-md z-10"
        title="Entrada do fluxo"
      />

      {/* Cabeçalho: única zona que arrasta o nó no canvas (React Flow dragHandle) */}
      <div className="h-11 px-2 flex items-center gap-1 rounded-t-[10px] border-b border-indigo-100 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white">
        <div
          className="flow-robot-drag-handle flex items-center gap-1.5 shrink-0 cursor-grab active:cursor-grabbing select-none py-1 pl-1 pr-2 rounded-lg hover:bg-white/10"
          title="Arrastar bloco"
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-white/15 ring-1 ring-white/25">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <GripVertical className="w-4 h-4 text-white/85" aria-hidden />
        </div>
        <input
          value={data.label}
          onChange={(e) => data.onChange?.(id, { label: e.target.value })}
          className="nodrag flex-1 min-w-0 bg-transparent text-sm font-semibold outline-none placeholder:text-indigo-200"
        />
        <div className="relative shrink-0 nodrag">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="w-7 h-7 rounded-full hover:bg-white/15 text-white"
            aria-label="Menu do bloco"
          >
            ⋮
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-9 z-20 w-48 rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden text-slate-800">
              <button
                type="button"
                className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 text-slate-700"
                onClick={() => {
                  data.onOpenActions?.(id);
                  setMenuOpen(false);
                }}
              >
                Catálogo de ações…
              </button>
              <button
                type="button"
                className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 text-slate-700"
                onClick={() => setMenuOpen(false)}
              >
                Renomear
              </button>
              <button
                type="button"
                className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 text-slate-700"
                onClick={() => {
                  data.onDuplicateAction?.(id);
                  setMenuOpen(false);
                }}
              >
                Duplicar
              </button>
              <button
                type="button"
                className="w-full text-left px-3 py-2 text-sm hover:bg-rose-50 text-rose-600 border-t border-slate-100"
                onClick={() => {
                  data.onDeleteAction?.(id);
                  setMenuOpen(false);
                }}
              >
                Excluir
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Corpo: lista sortável (sem nodrag no wrapper — evita travar o @dnd-kit). Área cinza = conteúdo. */}
      <div className="p-3">
        <div className="nodrag rounded-xl bg-slate-50 border border-slate-200/80 p-2 space-y-2 min-h-[72px] overflow-hidden max-w-full">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis]}
            onDragStart={(event: DragStartEvent) => {
              const ev = event.activatorEvent;
              if (ev && 'stopPropagation' in ev) (ev as Event).stopPropagation();
            }}
            onDragEnd={(event: DragEndEvent) => {
              const activeItemId = String(event.active.id ?? '');
              const overItemId = String(event.over?.id ?? '');
              if (!activeItemId || !overItemId || activeItemId === overItemId) return;
              data.onReorderItems?.(id, activeItemId, overItemId);
            }}
          >
            <SortableContext items={items.map((it) => it.id)} strategy={verticalListSortingStrategy}>
              {items.map((item) => (
                <SortableActionItem key={item.id} item={item} nodeId={id} data={data} />
              ))}
            </SortableContext>
          </DndContext>

          {data.blockType === 'wait_seconds' && (
            <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
              <label className="text-xs text-slate-500">Tempo (segundos)</label>
              <input
                type="number"
                min={1}
                value={data.waitSeconds || 5}
                onChange={(e) => data.onChange?.(id, { waitSeconds: Number(e.target.value || 5) })}
                className="mt-1 w-full h-9 border border-slate-200 rounded-lg px-2 text-sm"
              />
            </div>
          )}

          {usesIfElseHandles && (
            <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
              <label className="text-xs text-slate-500">Condição</label>
              <input
                value={data.conditionText || ''}
                onChange={(e) => data.onChange?.(id, { conditionText: e.target.value })}
                className="mt-1 w-full h-9 border border-slate-200 rounded-lg px-2 text-sm"
              />
            </div>
          )}

          {/* Conteúdo: apenas mensagens/ações dentro deste bloco (não cria nó no mapa) */}
          <div className="flex justify-center pt-2 mt-1 border-t border-slate-200/70">
            <button
              type="button"
              onClick={() => data.onOpenActions?.(id)}
              className="nodrag h-10 w-10 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[22px] font-bold leading-none shadow-md hover:bg-indigo-700 transition-colors"
              title="Abrir ações disponíveis para este bloco"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {!isMenuNode && !usesIfElseHandles && (
        <Handle
          type="source"
          position={Position.Bottom}
          className="!w-6 !h-6 !bg-indigo-600 !border-2 !border-white !rounded-full !shadow-md"
          title="Conectar saída ao próximo bloco (arraste o fio)"
        >
          <span className="text-[13px] font-bold text-white leading-none pointer-events-none">+</span>
        </Handle>
      )}

      {isMenuNode && (
        <div className="relative px-2 pb-8 pt-1">
          {menuOptions.map((opt, i) => (
            <Fragment key={`opt-handle-${i}`}>
              <Handle
                id={`opt-${i}`}
                type="source"
                position={Position.Bottom}
                style={{ left: `${((i + 1) / (menuOptions.length + 1)) * 100}%` }}
                className="!w-5 !h-5 !bg-pink-600 !border-2 !border-white !rounded-full !shadow-sm"
              />
              <div
                className="absolute text-[9px] text-pink-700 font-semibold whitespace-nowrap pointer-events-none"
                style={{
                  left: `${((i + 1) / (menuOptions.length + 1)) * 100}%`,
                  transform: 'translateX(-50%)',
                  bottom: '-4px',
                }}
              >
                {opt.length > 18 ? `${opt.slice(0, 16)}…` : opt}
              </div>
            </Fragment>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => data.onQuickAdd?.(id)}
        className="nodrag absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[14px] font-bold hover:bg-indigo-700 shadow"
        title="Próximo passo: criar novo bloco e conectar"
      >
        +
      </button>

      {usesIfElseHandles && (
        <>
          <Handle
            id="true"
            type="source"
            position={Position.Bottom}
            style={{ left: '28%' }}
            className="!w-5 !h-5 !bg-emerald-600 !border-2 !border-white !rounded-full !shadow-sm"
          >
            <span className="text-[11px] font-bold text-white leading-none">+</span>
          </Handle>
          <Handle
            id="false"
            type="source"
            position={Position.Bottom}
            style={{ left: '72%' }}
            className="!w-5 !h-5 !bg-rose-600 !border-2 !border-white !rounded-full !shadow-sm"
          >
            <span className="text-[11px] font-bold text-white leading-none">+</span>
          </Handle>
          <div className="absolute -bottom-6 left-[23%] text-[10px] text-emerald-600 font-bold">SIM</div>
          <div className="absolute -bottom-6 right-[23%] text-[10px] text-rose-600 font-bold">NÃO</div>
        </>
      )}
    </div>
  );
});

RobotGroupNodeInner.displayName = 'RobotGroupNodeInner';

export const RobotGroupNode = memo(RobotGroupNodeInner);
