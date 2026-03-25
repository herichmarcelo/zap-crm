import { useMemo, useState } from 'react';
import { useCRM } from '../context/CRMContext';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, MessageSquare, MoreVertical, Zap } from 'lucide-react';
import { ContactAvatar } from '../components/ContactAvatar';
import { formatConversationLastMessagePreview } from '../utils/chatPreviewText';
import { useSettings } from '../context/SettingsContext';

const COLUMNS = [
  { id: 'new', title: 'Novos', color: 'emerald' },
  { id: 'in_progress', title: 'Em Atendimento', color: 'sky' },
  { id: 'waiting', title: 'Aguardando', color: 'amber' },
  { id: 'finished', title: 'Finalizados', color: 'slate' },
] as const;

type ColumnId = (typeof COLUMNS)[number]['id'];

const colorClasses = {
  emerald: {
    dot: 'bg-emerald-500 shadow-emerald-200',
    columnRing: 'ring-emerald-400/40',
    columnBg: 'bg-emerald-500/[0.06]',
    cardHoverBorder: 'hover:border-emerald-200/80',
    cardIconBg: 'bg-emerald-50',
    cardIconText: 'text-emerald-600',
  },
  sky: {
    dot: 'bg-sky-500 shadow-sky-200',
    columnRing: 'ring-sky-400/40',
    columnBg: 'bg-sky-500/[0.06]',
    cardHoverBorder: 'hover:border-sky-200/80',
    cardIconBg: 'bg-sky-50',
    cardIconText: 'text-sky-600',
  },
  amber: {
    dot: 'bg-amber-500 shadow-amber-200',
    columnRing: 'ring-amber-400/40',
    columnBg: 'bg-amber-500/[0.06]',
    cardHoverBorder: 'hover:border-amber-200/80',
    cardIconBg: 'bg-amber-50',
    cardIconText: 'text-amber-600',
  },
  slate: {
    dot: 'bg-slate-500 shadow-slate-200',
    columnRing: 'ring-slate-400/40',
    columnBg: 'bg-slate-500/[0.06]',
    cardHoverBorder: 'hover:border-slate-200/80',
    cardIconBg: 'bg-slate-50',
    cardIconText: 'text-slate-600',
  },
} as const;

function collisionDetection(args: Parameters<typeof pointerWithin>[0]) {
  const pointer = pointerWithin(args);
  if (pointer.length) return pointer;
  return rectIntersection(args);
}

export type KanbanProps = {
  onOpenConversation?: (conversation: any) => void;
};

export const Kanban = ({ onOpenConversation }: KanbanProps) => {
  const { conversations, updateKanbanStatus } = useCRM();
  const [activeId, setActiveId] = useState<number | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor)
  );

  const activeConversation = useMemo(
    () => (activeId != null ? conversations.find((c) => c.id === activeId) : undefined),
    [activeId, conversations]
  );

  const resolveTargetColumn = (overId: string | number): ColumnId | undefined => {
    const sid = String(overId);
    if (COLUMNS.some((c) => c.id === sid)) return sid as ColumnId;
    const overConv = conversations.find((c) => c.id === Number(overId));
    if (overConv?.kanbanStatus && COLUMNS.some((c) => c.id === overConv.kanbanStatus)) {
      return overConv.kanbanStatus as ColumnId;
    }
    return undefined;
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(Number(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;

    const draggedId = Number(active.id);
    const target = resolveTargetColumn(over.id);
    if (!target) return;

    const current = conversations.find((c) => c.id === draggedId);
    if (current && current.kanbanStatus !== target) {
      updateKanbanStatus(draggedId, target);
    }
  };

  const handleDragCancel = () => setActiveId(null);

  return (
    <div className="h-full flex flex-col space-y-6 animate-in fade-in duration-500 min-h-0">
      <div className="shrink-0">
        <h1 className="text-2xl font-black text-slate-800 tracking-tight">Lead Pipeline</h1>
        <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">
          Arraste pelas colunas · Clique no card para abrir o atendimento
        </p>
      </div>

      <div className="flex-1 min-h-0 overflow-x-auto pb-4">
        <DndContext
          sensors={sensors}
          collisionDetection={collisionDetection}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <div className="flex gap-6 h-full min-h-[420px] min-w-max items-stretch">
            {COLUMNS.map((col) => (
              <KanbanColumn
                key={col.id}
                column={col}
                items={conversations.filter((c) => c.kanbanStatus === col.id)}
                onOpenConversation={onOpenConversation}
              />
            ))}
          </div>

          <DragOverlay dropAnimation={{ duration: 200, easing: 'cubic-bezier(0.25,1,0.5,1)' }}>
            {activeConversation ? (
              <KanbanCardStatic item={activeConversation} color={activeConversation.kanbanStatus} />
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>
    </div>
  );
};

const KanbanColumn = ({
  column,
  items,
  onOpenConversation,
}: {
  column: (typeof COLUMNS)[number];
  items: any[];
  onOpenConversation?: (c: any) => void;
}) => {
  const c = (colorClasses as any)[column.color] || colorClasses.emerald;
  const { setNodeRef, isOver } = useDroppable({ id: column.id });

  return (
    <div className="w-80 flex flex-col rounded-3xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/90 shadow-[0_1px_0_rgba(15,23,42,0.04)] backdrop-blur-sm min-h-0">
      <div className="flex items-center justify-between mb-3 px-4 pt-4 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className={`w-2 h-2 rounded-full shrink-0 shadow-lg ${c.dot}`} />
          <h3 className="font-black text-sm text-slate-700 uppercase tracking-wider truncate">
            {column.title}
          </h3>
          <span className="text-[10px] font-black text-slate-500 bg-white/90 px-2 py-0.5 rounded-full border border-slate-100 shrink-0">
            {items.length}
          </span>
        </div>
        <button
          type="button"
          className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors"
          aria-label="Opções da coluna"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </div>

      <div
        ref={setNodeRef}
        className={[
          'flex-1 mx-2 mb-3 px-2 pt-1 pb-3 rounded-2xl border border-dashed min-h-[200px] overflow-y-auto space-y-3 transition-all duration-200',
          isOver
            ? `border-transparent ring-2 ${c.columnRing} ${c.columnBg} shadow-inner`
            : 'border-slate-200/70 bg-slate-50/40',
        ].join(' ')}
      >
        {items.map((item) => (
          <KanbanCard
            key={item.id}
            item={item}
            color={column.color}
            onOpenConversation={onOpenConversation}
          />
        ))}
        {items.length === 0 && (
          <div className="h-36 rounded-2xl flex flex-col items-center justify-center text-slate-400 text-center px-4">
            <p className="text-[11px] font-bold uppercase tracking-widest">Solte cards aqui</p>
            <p className="text-[10px] font-medium text-slate-400 mt-1 leading-relaxed">
              Arraste pela alça ⋮⋮ ou segure e mova o card
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

const KanbanCard = ({
  item,
  color,
  onOpenConversation,
}: {
  item: any;
  color: string;
  onOpenConversation?: (c: any) => void;
}) => {
  const { formatAppTime } = useSettings();
  const c = (colorClasses as any)[color] || colorClasses.emerald;
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.id });

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.35 : 1,
  };

  const openChat = () => {
    onOpenConversation?.(item);
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={[
        'bg-white rounded-2xl border border-slate-100 shadow-sm transition-all duration-200 group',
        'hover:shadow-md',
        c.cardHoverBorder,
        isDragging ? 'ring-2 ring-slate-300/50 scale-[0.98]' : '',
      ].join(' ')}
    >
      <div className="flex gap-0">
        <button
          type="button"
          className="shrink-0 w-9 flex items-center justify-center rounded-l-2xl border-r border-slate-100 text-slate-400 hover:text-slate-600 hover:bg-slate-50 cursor-grab active:cursor-grabbing touch-none"
          aria-label="Arrastar card"
          {...listeners}
          {...attributes}
        >
          <GripVertical className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={openChat}
          className="flex-1 text-left p-3 pl-2 pr-3 rounded-r-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 focus-visible:ring-offset-2"
        >
          <div className="flex justify-between items-start mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <ContactAvatar
                name={item.contact?.name ?? '?'}
                url={item.contact?.profilePicUrl}
                contactId={item.contact?.id}
                size="xs"
              />
              <div className="min-w-0">
                <h4 className="text-xs font-black text-slate-800 truncate max-w-[160px]">
                  {item.contact?.name ?? 'Sem nome'}
                </h4>
                <p className="text-[9px] font-bold text-slate-400 tracking-tighter">
                  {item.contact?.phone ?? '—'}
                </p>
              </div>
            </div>
            {item.aiPriority === 'high' && (
              <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
            )}
          </div>

          <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed mb-3">
            {item.lastMessage
              ? formatConversationLastMessagePreview(item.lastMessage.body, item.lastMessage.fromMe) ||
                'Nenhuma mensagem recente…'
              : 'Nenhuma mensagem recente…'}
          </p>

          <div className="flex items-center justify-between pt-2 border-t border-slate-50">
            <div className="flex items-center gap-1.5 text-[9px] font-black text-sky-600 uppercase tracking-tighter">
              <MessageSquare className="w-3 h-3" />
              Abrir conversa
            </div>
            <div className="text-[9px] font-bold text-slate-400">
              {item.lastMessage?.timestamp ? formatAppTime(item.lastMessage.timestamp) : '—'}
            </div>
          </div>
        </button>
      </div>
    </div>
  );
};

/** Card só para o DragOverlay (sem hooks de drag) */
const KanbanCardStatic = ({ item, color }: { item: any; color: string }) => {
  const col = COLUMNS.find((x) => x.id === color)?.color ?? 'emerald';
  const cc = (colorClasses as any)[col] || colorClasses.emerald;

  return (
    <div
      className={`w-[272px] bg-white rounded-2xl border border-slate-200 shadow-xl ${cc.cardHoverBorder} cursor-grabbing ring-2 ring-slate-900/5`}
    >
      <div className="flex gap-0">
        <div className="shrink-0 w-9 flex items-center justify-center rounded-l-2xl border-r border-slate-100 bg-slate-50 text-slate-500">
          <GripVertical className="w-4 h-4" />
        </div>
        <div className="flex-1 p-3 pl-2">
          <div className="flex justify-between items-start mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <ContactAvatar
                name={item.contact?.name ?? '?'}
                url={item.contact?.profilePicUrl}
                contactId={item.contact?.id}
                size="xs"
              />
              <div className="min-w-0">
                <h4 className="text-xs font-black text-slate-800 truncate max-w-[160px]">
                  {item.contact?.name ?? 'Sem nome'}
                </h4>
                <p className="text-[9px] font-bold text-slate-400 tracking-tighter">
                  {item.contact?.phone ?? '—'}
                </p>
              </div>
            </div>
            {item.aiPriority === 'high' && (
              <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
            )}
          </div>
          <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
            {item.lastMessage
              ? formatConversationLastMessagePreview(item.lastMessage.body, item.lastMessage.fromMe) ||
                'Nenhuma mensagem recente…'
              : 'Nenhuma mensagem recente…'}
          </p>
        </div>
      </div>
    </div>
  );
};
