import { memo, useMemo, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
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
  Settings,
  Bot,
  MessageSquare,
} from 'lucide-react';
import type { BotActionItem, BotNodeData } from './types';
import { parseMenuPreview } from './menu-utils';
import { RobotGroupNode } from './RobotGroupNode';

type FlowBotNodeProps = { id: string; data: BotNodeData };

const FlowBotNodeInner = memo(({ id, data }: FlowBotNodeProps) => {
  const isStart = data.blockType === 'start';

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
      activationConstraint: { distance: 8 },
    }),
  );

  const SortableActionItem = memo(({ item }: { item: BotActionItem }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
      id: item.id,
      animateLayoutChanges: defaultAnimateLayoutChanges,
    });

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
      opacity: isDragging ? 0.38 : 1,
      zIndex: isDragging ? 60 : undefined,
      position: 'relative',
      touchAction: 'none',
    };

    const menuPreview = item.type === 'send_menu' ? parseMenuPreview(item.message) : null;

    const borderClass = isDragging
      ? 'border-indigo-400 shadow-lg shadow-indigo-200/50 ring-2 ring-indigo-200/70'
      : data.selectedItemId === item.id
        ? 'border-indigo-500 ring-1 ring-indigo-300'
        : 'border-slate-200';

    return (
      <div
        ref={setNodeRef}
        style={style}
        className={`border rounded-lg p-2 bg-white shadow-sm transition-[box-shadow,border-color,opacity] max-w-full cursor-grab active:cursor-grabbing ${borderClass}`}
        {...attributes}
        {...dragListeners}
      >
        <div className="flex items-stretch gap-2 min-w-0">
          <div className="w-9 h-9 mt-0.5 rounded-lg flex items-center justify-center shrink-0 bg-pink-100">
            <MessageSquare className="w-4 h-4 text-pink-600" />
          </div>

          <div className="flex-1 min-w-0">
            <div
              role="button"
              tabIndex={0}
              className="text-left w-full text-[13px] font-semibold text-slate-800 leading-tight mb-1 hover:text-indigo-700 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                data.onOpenMessageEditor?.(id, item.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  data.onOpenMessageEditor?.(id, item.id);
                }
              }}
            >
              {item.label}
            </div>

            {(item.type === 'send_message' || item.type === 'ask_question' || item.type === 'send_menu') && (
              <textarea
                value={item.message || ''}
                onChange={(e) => data.onUpdateItem?.(id, item.id, { message: e.target.value })}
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
  });
  SortableActionItem.displayName = 'SortableActionItem';

  const waitLimitLabel =
    data.startWaitLimitSeconds == null
      ? 'Sem limite'
      : `${data.startWaitLimitSeconds} ${
          data.startWaitLimitSeconds === 1 ? 'segundo' : 'segundos'
        }`;
  const toleranceLabel =
    (data.startToleranceSeconds ?? 0) === 0
      ? 'Imediatamente'
      : `${data.startToleranceSeconds} ${
          (data.startToleranceSeconds ?? 0) === 1 ? 'segundo' : 'segundos'
        }`;

  if (!isStart) {
    return <RobotGroupNode id={id} data={data} />;
  }

  return (
    <div
      className={`relative w-[330px] rounded-[12px] border-2 shadow-lg bg-white ${
        data.selected ? 'border-indigo-500 ring-2 ring-indigo-200/60' : 'border-indigo-600'
      }`}
    >
      <div className="h-11 px-2 flex items-center gap-1 rounded-t-[10px] border-b border-indigo-100 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white">
        <div
          className="flow-robot-drag-handle flex items-center gap-1.5 shrink-0 cursor-grab active:cursor-grabbing select-none py-1 pl-1 pr-2 rounded-lg hover:bg-white/10"
          title="Arrastar bloco Início"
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
            title="Configurações do início"
            onClick={() => data.onOpenStartSettings?.(id)}
            className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-3">
        <div className="nodrag rounded-xl bg-slate-50 border border-slate-200/80 p-2 space-y-2 min-h-[72px] overflow-hidden max-w-full">
          <div className="space-y-1 nodrag">
            <div className="h-8 rounded-md border border-slate-200 bg-white px-2 flex items-center text-[12px] text-slate-700 shadow-sm">
              <span className="font-medium mr-1">Limite de espera:</span> {waitLimitLabel}
            </div>
            <div className="h-8 rounded-md border border-slate-200 bg-white px-2 flex items-center text-[12px] text-slate-700 shadow-sm">
              <span className="font-medium mr-1">Tolerância:</span> {toleranceLabel}
            </div>
          </div>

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
                <SortableActionItem key={item.id} item={item} />
              ))}
            </SortableContext>
          </DndContext>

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

      <Handle
        id="start-out"
        type="source"
        position={Position.Right}
        style={{ top: 22 }}
        className="!w-5 !h-5 !bg-indigo-600 !border-2 !border-white !shadow-md z-10"
        title="Conectar ao próximo bloco (arraste o fio)"
      />

      <button
        type="button"
        onClick={() => data.onQuickAdd?.(id)}
        className="nodrag absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[14px] font-bold hover:bg-indigo-700 shadow"
        title="Próximo passo: criar novo bloco e conectar"
      >
        +
      </button>
    </div>
  );
});

FlowBotNodeInner.displayName = 'FlowBotNodeInner';

export const FlowBotNode = memo(FlowBotNodeInner);
