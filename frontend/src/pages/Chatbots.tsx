import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  addEdge,
  useEdgesState,
  useNodesState,
} from '@xyflow/react';
import type { Connection, Edge } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Search,
  Plus,
  Bot,
  Workflow,
  ArrowLeft,
  Save,
  X,
  Settings,
  Pencil,
  Copy,
  Trash2,
  Square,
  Play,
} from 'lucide-react';
import { API_URL } from '../config';
import type { ActionId, BlockType, BotActionItem, BotNodeData } from '../features/chatbot-flow/types';
import type { BotFlowNode } from '../features/chatbot-flow/flow-types';
import { parseMenuPreview, serializeMenuMessage } from '../features/chatbot-flow/menu-utils';
import { getBlockDefaults, getBlockDefaultsFromAction } from '../features/chatbot-flow/defaults';
import { ACTION_CATALOG, ACTION_REGISTRY } from '../features/chatbot-flow/registry';
import { pickSourceHandleForNewEdge } from '../features/chatbot-flow/edge-handles';
import { FlowBotNode } from '../features/chatbot-flow/FlowBotNode';
import { DeletableSmoothEdge } from '../features/chatbot-flow/DeletableSmoothEdge';
import { NodePropertySidebar } from '../features/chatbot-flow/NodePropertySidebar';

type TeamRow = { id: number; name: string };
type AgentRow = { id: number; name: string };
type InstanceRow = { instanceId: string; name: string };
type ChatbotRow = {
  id: number;
  name: string;
  description?: string | null;
  channelType: string;
  mode: string;
  archived: boolean;
  active: boolean;
  team?: TeamRow | null;
  updatedAt?: string;
  instanceIds?: string[];
  agentIds?: number[];
  flowJson?: string | null;
};

const genId = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

const START_SECONDS_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 35, 40];
const START_MAX_INACTIVITY_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 5 * 60, label: '5 minutos' },
  { value: 10 * 60, label: '10 minutos' },
  { value: 20 * 60, label: '20 minutos' },
  { value: 30 * 60, label: '30 minutos' },
  { value: 40 * 60, label: '40 minutos' },
  { value: 60 * 60, label: '1 hora' },
  { value: 2 * 60 * 60, label: '2 horas' },
  { value: 4 * 60 * 60, label: '4 horas' },
  { value: 5 * 60 * 60, label: '5 horas' },
  { value: 8 * 60 * 60, label: '8 horas' },
  { value: 12 * 60 * 60, label: '12 horas' },
  { value: 18 * 60 * 60, label: '18 horas' },
  { value: 24 * 60 * 60, label: '24 horas' },
  { value: 48 * 60 * 60, label: '48 horas' },
  { value: 72 * 60 * 60, label: '72 horas' },
];

const nodeTypes = { botNode: FlowBotNode };
const edgeTypes = { deletable: DeletableSmoothEdge };

function ChatbotsInner() {
  const [activeTab, setActiveTab] = useState<'atendimento' | 'automacao'>('atendimento');
  const [chatbots, setChatbots] = useState<ChatbotRow[]>([]);
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [form, setForm] = useState({
    name: '',
    description: '',
    channelType: 'whatsapp',
    teamId: '',
  });
  const [createInstances, setCreateInstances] = useState<InstanceRow[]>([]);
  const [createAgents, setCreateAgents] = useState<AgentRow[]>([]);
  const [createSelectedInstances, setCreateSelectedInstances] = useState<string[]>([]);
  const [createSelectedAgents, setCreateSelectedAgents] = useState<number[]>([]);

  const [activateBot, setActivateBot] = useState<ChatbotRow | null>(null);
  const [activateInstances, setActivateInstances] = useState<InstanceRow[]>([]);
  const [activateAgents, setActivateAgents] = useState<AgentRow[]>([]);
  const [activateSelectedInstances, setActivateSelectedInstances] = useState<string[]>([]);
  const [activateSelectedAgents, setActivateSelectedAgents] = useState<number[]>([]);
  const [activateSaving, setActivateSaving] = useState(false);

  const [duplicateBot, setDuplicateBot] = useState<ChatbotRow | null>(null);
  const [duplicateName, setDuplicateName] = useState('');
  const [duplicateDescription, setDuplicateDescription] = useState('');
  const [duplicateSelectedInstances, setDuplicateSelectedInstances] = useState<string[]>([]);
  const [duplicateSelectedAgents, setDuplicateSelectedAgents] = useState<number[]>([]);
  const [duplicateSaving, setDuplicateSaving] = useState(false);

  const openActivateModal = async (cb: ChatbotRow) => {
    setActivateBot(cb);
    setActivateSelectedInstances(cb.instanceIds || []);
    setActivateSelectedAgents(cb.agentIds || []);
    try {
      const [iRes, aRes] = await Promise.all([
        fetch(`${API_URL}/chat/instances`),
        fetch(`${API_URL}/chat/agents`),
      ]);
      setActivateInstances(await iRes.json().catch(() => []));
      setActivateAgents(await aRes.json().catch(() => []));
    } catch {}
  };

  const saveActivate = async () => {
    if (!activateBot) return;
    setActivateSaving(true);
    try {
      await fetch(`${API_URL}/chat/chatbots/${activateBot.id}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          active: true,
          instanceIds: activateSelectedInstances,
          agentIds: activateSelectedAgents,
        }),
      });
      setActivateBot(null);
      await loadAll();
    } finally {
      setActivateSaving(false);
    }
  };

  const deactivateBot = async (cb: ChatbotRow) => {
    await fetch(`${API_URL}/chat/chatbots/${cb.id}/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: false, instanceIds: [], agentIds: [] }),
    });
    await loadAll();
  };

  const openDuplicateModal = async (cb: ChatbotRow) => {
    setDuplicateBot(cb);
    setDuplicateName(`Cópia de ${cb.name}`);
    setDuplicateDescription(cb.description || '');
    setDuplicateSelectedInstances([]);
    setDuplicateSelectedAgents([]);
    try {
      const [iRes, aRes] = await Promise.all([
        fetch(`${API_URL}/chat/instances`),
        fetch(`${API_URL}/chat/agents`),
      ]);
      setActivateInstances(await iRes.json().catch(() => []));
      setActivateAgents(await aRes.json().catch(() => []));
    } catch {}
  };

  const saveDuplicate = async () => {
    if (!duplicateBot || !duplicateName.trim()) return;
    setDuplicateSaving(true);
    try {
      await fetch(`${API_URL}/chat/chatbots`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: duplicateName.trim(),
          description: duplicateDescription.trim() || undefined,
          channelType: duplicateBot.channelType,
          mode: duplicateBot.mode,
          instanceIds: duplicateSelectedInstances,
          agentIds: duplicateSelectedAgents,
          flowJson: duplicateBot.flowJson,
        }),
      });
      setDuplicateBot(null);
      await loadAll();
    } finally {
      setDuplicateSaving(false);
    }
  };

  const [chatbotToDelete, setChatbotToDelete] = useState<ChatbotRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingBotId, setEditingBotId] = useState<number | null>(null);

  const openEditInfoModal = async (cb: ChatbotRow) => {
    setEditingBotId(cb.id);
    setForm({
      name: cb.name,
      description: cb.description || '',
      channelType: cb.channelType || 'whatsapp',
      teamId: cb.team?.id ? String(cb.team.id) : '',
    });
    setCreateSelectedInstances(cb.instanceIds || []);
    setCreateSelectedAgents(cb.agentIds || []);
    setModalMode('edit');
    try {
      const [iRes, aRes] = await Promise.all([
        fetch(`${API_URL}/chat/instances`),
        fetch(`${API_URL}/chat/agents`),
      ]);
      setCreateInstances(await iRes.json().catch(() => []));
      setCreateAgents(await aRes.json().catch(() => []));
    } catch {}
  };

  const handleSaveBotInfo = async () => {
    if (!editingBotId || !form.name.trim()) return;
    setCreateError('');
    setCreating(true);
    try {
      await fetch(`${API_URL}/chat/chatbots/${editingBotId}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          description: form.description.trim(),
          channelType: form.channelType,
          teamId: form.teamId ? Number(form.teamId) : undefined,
          instanceIds: createSelectedInstances,
          agentIds: createSelectedAgents,
        }),
      });
      setModalMode(null);
      setEditingBotId(null);
      await loadAll();
    } catch (err) {
      console.error('Failed to update chatbot info', err);
    } finally {
      setCreating(false);
    }
  };

  const confirmDeleteBot = async () => {
    if (!chatbotToDelete) return;
    setIsDeleting(true);
    try {
      await fetch(`${API_URL}/chat/chatbots/${chatbotToDelete.id}/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: true }),
      });
      setChatbotToDelete(null);
      await loadAll();
    } catch (err) {
      console.error('Failed to delete chatbot', err);
    } finally {
      setIsDeleting(false);
    }
  };

  const [editing, setEditing] = useState<ChatbotRow | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishingFlow, setPublishingFlow] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('start');
  const [actionsPanelOpen, setActionsPanelOpen] = useState(false);
  const [actionSourceNodeId, setActionSourceNodeId] = useState<string>('start');
  const [messageEditorOpen, setMessageEditorOpen] = useState(false);
  const [messageEditorSourceNodeId, setMessageEditorSourceNodeId] = useState<string>('start');
  const [messageEditorItemId, setMessageEditorItemId] = useState<string | null>(null);
  const [messageEditorBlockType, setMessageEditorBlockType] = useState<'send_message' | 'send_menu'>(
    'send_message',
  );
  const [messageEditorType, setMessageEditorType] = useState<'text' | 'image' | 'video' | 'audio' | 'document'>('text');
  const [messageEditorText, setMessageEditorText] = useState('');
  const [menuEditorKind, setMenuEditorKind] = useState<'buttons' | 'list' | 'numeric'>('list');
  const [menuEditorFooter, setMenuEditorFooter] = useState('');
  const [menuEditorOptions, setMenuEditorOptions] = useState<string[]>(['Opção 1', 'Opção 2', 'Opção 3']);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [variablePickerOpen, setVariablePickerOpen] = useState(false);
  const [variableTargetField, setVariableTargetField] = useState<'message' | 'footer'>('message');
  const [startSettingsOpen, setStartSettingsOpen] = useState(false);
  const [startSettingsNodeId, setStartSettingsNodeId] = useState<string>('start');
  const [propertySidebarOpen, setPropertySidebarOpen] = useState(true);

  const initialNodes: BotFlowNode[] = [
    {
      id: 'start',
      type: 'botNode',
      position: { x: 100, y: 120 },
      data: getBlockDefaults('start'),
      draggable: true,
    },
    {
      id: 'send-1',
      type: 'botNode',
      position: { x: 520, y: 120 },
      data: getBlockDefaults('send_message'),
    },
  ];
  const initialEdges: Edge[] = [
    {
      id: 'e-start-send-1',
      source: 'start',
      target: 'send-1',
      sourceHandle: 'start-out',
      targetHandle: 'action-in',
      type: 'deletable',
      animated: true,
      style: { stroke: '#7c3aed', strokeWidth: 2 },
    },
  ];

  const [nodes, setNodes, onNodesChange] = useNodesState<BotFlowNode>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  const patchNodeData = useCallback((nodeId: string, patch: Partial<BotNodeData>) => {
    setNodes(prev =>
      prev.map(n => (n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n)),
    );
  }, []);

  const patchNodeSettings = useCallback((nodeId: string, patch: Record<string, unknown>) => {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId
          ? { ...n, data: { ...n.data, settings: { ...n.data.settings, ...patch } } }
          : n,
      ),
    );
  }, []);

  const patchNodeItem = useCallback(
    (nodeId: string, itemId: string, patch: Partial<BotActionItem>) => {
      setNodes(prev =>
        prev.map(n => {
          if (n.id !== nodeId) return n;
          const items = Array.isArray(n.data.items) ? n.data.items : [];
          return {
            ...n,
            data: {
              ...n.data,
              items: items.map(it => (it.id === itemId ? { ...it, ...patch } : it)),
            },
          };
        }),
      );
    },
    [],
  );

  const reorderNodeItems = useCallback(
    (nodeId: string, activeItemId: string, overItemId: string) => {
      setNodes(prev =>
        prev.map((n) => {
          if (n.id !== nodeId) return n;
          const items = Array.isArray(n.data.items) ? [...n.data.items] : [];
          const fromIndex = items.findIndex((it) => it.id === activeItemId);
          const toIndex = items.findIndex((it) => it.id === overItemId);
          if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return n;
          const [moved] = items.splice(fromIndex, 1);
          items.splice(toIndex, 0, moved);
          return {
            ...n,
            data: {
              ...n.data,
              items,
            },
          };
        }),
      );
    },
    [setNodes],
  );

  /** Catálogo “Ações disponíveis”: sempre insere no fim de `items` do nó de origem (não cria nó no mapa). */
  const addActionFromSource = useCallback(
    (sourceId: string, actionId: ActionId, label: string) => {
      const sourceNode = nodes.find((n) => n.id === sourceId);
      if (!sourceNode) return;

      const meta = ACTION_REGISTRY[actionId];
      const messageLike =
        actionId === 'send_template' ||
        actionId === 'ask_question' ||
        actionId === 'dynamic_question' ||
        actionId === 'send_menu';

      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== sourceId) return n;
          const currentItems: BotActionItem[] = Array.isArray(n.data.items)
            ? n.data.items
            : n.data.blockType !== 'start'
              ? [
                  {
                    id: genId('item'),
                    type: n.data.blockType,
                    label: n.data.label,
                    message: n.data.message,
                  },
                ]
              : [];

          if (messageLike) {
            const type: BlockType = meta?.blockType ?? 'send_message';
            const nextItem: BotActionItem = {
              id: genId('item'),
              type,
              label,
              actionId,
              message:
                type === 'send_message'
                  ? 'Olá! Em que posso te ajudar?'
                  : type === 'ask_question'
                    ? 'Qual opção deseja?'
                    : 'Qual setor você quer falar?\nOpção 1\nOpção 2\nOpção 3',
            };
            return {
              ...n,
              data: {
                ...n.data,
                items: [...currentItems, nextItem],
              },
            };
          }

          const defaults = getBlockDefaultsFromAction(actionId, label);
          const nextItem: BotActionItem = {
            id: genId('item'),
            type: defaults.blockType,
            label: defaults.label,
            message: defaults.message,
            actionId: defaults.actionId,
            settings: defaults.settings,
          };
          if (defaults.blockType === 'wait_seconds' && defaults.waitSeconds != null) {
            nextItem.waitSeconds = defaults.waitSeconds;
          }
          if (defaults.blockType === 'conditional' && defaults.conditionText) {
            nextItem.conditionText = defaults.conditionText;
          }

          return {
            ...n,
            data: {
              ...n.data,
              items: [...currentItems, nextItem],
            },
          };
        }),
      );
      setSelectedNodeId(sourceId);
      setActionsPanelOpen(false);
    },
    [nodes, setNodes],
  );

  const addMessageActionFromSource = useCallback(
    (
      sourceId: string,
      payload: {
        label: string;
        message: string;
        contentType: 'text' | 'image' | 'video' | 'audio' | 'document';
      },
    ) => {
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== sourceId) return n;
          const currentItems: BotActionItem[] = Array.isArray(n.data.items)
            ? n.data.items
            : n.data.blockType !== 'start'
              ? [
                  {
                    id: genId('item'),
                    type: n.data.blockType,
                    label: n.data.label,
                    message: n.data.message,
                  },
                ]
              : [];
          const nextItem: BotActionItem = {
            id: genId('item'),
            type: 'send_message',
            label: payload.label || 'Enviar mensagem',
            message: payload.message,
            contentType: payload.contentType,
          };
          return {
            ...n,
            data: {
              ...n.data,
              items: [...currentItems, nextItem],
            },
          };
        }),
      );
      setSelectedNodeId(sourceId);
    },
    [setNodes],
  );

  const addMenuActionFromSource = useCallback(
    (
      sourceId: string,
      payload: {
        label: string;
        message: string;
      },
    ) => {
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== sourceId) return n;
          const currentItems: BotActionItem[] = Array.isArray(n.data.items)
            ? n.data.items
            : n.data.blockType !== 'start'
              ? [
                  {
                    id: genId('item'),
                    type: n.data.blockType,
                    label: n.data.label,
                    message: n.data.message,
                  },
                ]
              : [];
          const nextItem: BotActionItem = {
            id: genId('item'),
            type: 'send_menu',
            label: payload.label || 'Enviar menu',
            message: payload.message,
            contentType: 'text',
          };
          return {
            ...n,
            data: {
              ...n.data,
              items: [...currentItems, nextItem],
            },
          };
        }),
      );
      setSelectedNodeId(sourceId);
    },
    [setNodes],
  );

  const openMessageEditorForItem = useCallback(
    (nodeId: string, itemId: string) => {
      const node = nodes.find((n) => n.id === nodeId);
      const item = node?.data?.items?.find((it) => it.id === itemId);
      if (!node || !item) return;
      const itemType = item.type === 'send_menu' ? 'send_menu' : 'send_message';
      const menuData = itemType === 'send_menu' ? parseMenuPreview(item.message) : null;
      setMessageEditorSourceNodeId(nodeId);
      setMessageEditorItemId(itemId);
      setMessageEditorBlockType(itemType);
      setMessageEditorType(
        (item.contentType as 'text' | 'image' | 'video' | 'audio' | 'document') || 'text',
      );
      setMessageEditorText(itemType === 'send_menu' ? menuData?.prompt || '' : String(item.message || ''));
      setMenuEditorOptions(itemType === 'send_menu' ? menuData?.options || ['Opção 1', 'Opção 2', 'Opção 3'] : ['Opção 1', 'Opção 2', 'Opção 3']);
      setMenuEditorKind('list');
      setMenuEditorFooter('');
      setEmojiPickerOpen(false);
      setMessageEditorOpen(true);
      setActionsPanelOpen(false);
      setSelectedNodeId(nodeId);
    },
    [nodes],
  );

  const quickAddNodeFromSource = useCallback(
    (sourceId: string) => {
      const sourceNode = nodes.find(n => n.id === sourceId);
      if (!sourceNode) return;
      const newId = genId('group');
      const newNode: BotFlowNode = {
        id: newId,
        type: 'botNode',
        position: { x: sourceNode.position.x + 360, y: sourceNode.position.y + 20 },
        data: {
          ...getBlockDefaults('send_message', 'Novo Grupo'),
          message: '',
          items: [],
        },
      };
      setNodes(prev => [...prev, newNode]);
      setEdges((prev) => {
        const nextHandle = pickSourceHandleForNewEdge(sourceNode, prev);
        const withoutStartOut =
          sourceId === 'start' ? prev.filter((e) => e.source !== 'start') : prev;
        return [
          ...withoutStartOut,
          {
            id: genId('e'),
            source: sourceId,
            sourceHandle: nextHandle,
            target: newId,
            targetHandle: 'action-in',
            type: 'deletable',
            animated: true,
            style: {
              stroke: sourceId === 'start' ? '#7c3aed' : '#6366f1',
              strokeWidth: 2,
            },
          },
        ];
      });
      setSelectedNodeId(newId);
    },
    [nodes, setEdges, setNodes],
  );

  const openActionsPanel = useCallback((sourceId: string) => {
    setActionSourceNodeId(sourceId);
    setSelectedNodeId(sourceId);
    setActionsPanelOpen(true);
    setMessageEditorOpen(false);
  }, []);

  const applyFormat = useCallback(
    (kind: 'bold' | 'italic' | 'underline', field: 'message' | 'footer' = 'message') => {
      const value = field === 'message' ? messageEditorText : menuEditorFooter;
      if (!value?.trim()) return;
      const wrapped =
        kind === 'bold'
          ? `*${value}*`
          : kind === 'italic'
            ? `_${value}_`
            : `<u>${value}</u>`;
      if (field === 'message') setMessageEditorText(wrapped);
      else setMenuEditorFooter(wrapped);
    },
    [menuEditorFooter, messageEditorText],
  );

  const insertVariable = useCallback(
    (token: string) => {
      if (variableTargetField === 'message') {
        setMessageEditorText((prev) => `${prev}${token}`);
      } else {
        setMenuEditorFooter((prev) => `${prev}${token}`);
      }
      setVariablePickerOpen(false);
    },
    [variableTargetField],
  );

  const openStartSettings = useCallback((nodeId: string) => {
    setStartSettingsNodeId(nodeId);
    setSelectedNodeId(nodeId);
    setStartSettingsOpen(true);
    setActionsPanelOpen(false);
  }, []);

  const deleteNodeAndRelations = useCallback(
    (nodeId: string) => {
      if (nodeId === 'start') return;
      setNodes(prev => prev.filter(n => n.id !== nodeId));
      setEdges(prev => prev.filter(e => e.source !== nodeId && e.target !== nodeId));
      setSelectedNodeId(prev => (prev === nodeId ? 'start' : prev));
    },
    [setEdges, setNodes],
  );

  const duplicateNode = useCallback(
    (nodeId: string) => {
      const node = nodes.find(n => n.id === nodeId);
      if (!node || node.id === 'start') return;
      const dupId = genId('dup');
      const dup: BotFlowNode = {
        ...node,
        id: dupId,
        position: { x: node.position.x + 40, y: node.position.y + 40 },
        data: {
          ...node.data,
          label: `${node.data.label} (cópia)`,
        },
      };
      setNodes(prev => [...prev, dup]);
      setSelectedNodeId(dupId);
    },
    [nodes, setNodes],
  );

  /** Só o cabeçalho `.flow-robot-drag-handle` move o nó no canvas (evita conflito com DnD interno). */
  const visualNodes = useMemo(
    () =>
      nodes.map(n => ({
        ...n,
        dragHandle: '.flow-robot-drag-handle',
        data: {
          ...n.data,
          selected: selectedNodeId === n.id,
          selectedItemId:
            messageEditorOpen && messageEditorSourceNodeId === n.id
              ? messageEditorItemId
              : null,
          onChange: patchNodeData,
          onUpdateItem: patchNodeItem,
          onOpenMessageEditor: openMessageEditorForItem,
          onReorderItems: reorderNodeItems,
          onAddAction: addActionFromSource,
          onOpenActions: openActionsPanel,
          onOpenStartSettings: openStartSettings,
          onQuickAdd: quickAddNodeFromSource,
          onDeleteAction: deleteNodeAndRelations,
          onDuplicateAction: duplicateNode,
        },
      })),
    [
      nodes,
      selectedNodeId,
      patchNodeData,
      patchNodeItem,
      openMessageEditorForItem,
      reorderNodeItems,
      addActionFromSource,
      deleteNodeAndRelations,
      duplicateNode,
      openActionsPanel,
      openStartSettings,
      quickAddNodeFromSource,
      messageEditorOpen,
      messageEditorSourceNodeId,
      messageEditorItemId,
    ],
  );

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cbRes, teamRes] = await Promise.all([
        fetch(`${API_URL}/chat/chatbots`),
        fetch(`${API_URL}/chat/teams`),
      ]);
      const [cbData, teamData] = await Promise.all([cbRes.json(), teamRes.json()]);
      setChatbots(Array.isArray(cbData) ? cbData : []);
      setTeams(Array.isArray(teamData) ? teamData : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!editing) return;
    fetch(`${API_URL}/chat/chatbots/${editing.id}/flow`)
      .then(r => r.json())
      .then(flow => {
        const loadedNodes = Array.isArray(flow?.nodes) ? flow.nodes : [];
        const loadedEdges = Array.isArray(flow?.edges) ? flow.edges : [];
        if (!loadedNodes.length) {
          setNodes(initialNodes);
          setEdges(initialEdges);
          setSelectedNodeId('send-1');
          return;
        }
        const mappedNodes: BotFlowNode[] = loadedNodes.map((n: any, idx: number) => ({
          id: String(n.id || genId('node')),
          type: 'botNode',
          position: n.position || { x: 120 + idx * 300, y: 120 },
          data: {
            ...getBlockDefaults((n.type as BlockType) || 'send_message', n.label || 'Bloco'),
            blockType: (n.type as BlockType) || 'send_message',
            actionId: (n.actionId as ActionId | undefined) || undefined,
            settings:
              n.settings && typeof n.settings === 'object'
                ? (n.settings as Record<string, unknown>)
                : undefined,
            label: String(n.label || 'Bloco'),
            message: n.message != null ? String(n.message) : undefined,
            items: Array.isArray(n.items)
              ? n.items.map((it: any) => ({
                  id: String(it.id || genId('item')),
                  type: (it.type as BlockType) || 'send_message',
                  label: String(it.label || 'Enviar mensagem'),
                  message: it.message != null ? String(it.message) : undefined,
                }))
              : undefined,
            waitSeconds: n.waitSeconds != null ? Number(n.waitSeconds) : undefined,
            conditionText: n.conditionText != null ? String(n.conditionText) : undefined,
            startWaitLimitSeconds:
              n.startWaitLimitSeconds !== undefined
                ? n.startWaitLimitSeconds === null
                  ? null
                  : Number(n.startWaitLimitSeconds)
                : undefined,
            startToleranceSeconds:
              n.startToleranceSeconds != null ? Number(n.startToleranceSeconds) : undefined,
            startResponseSendDelaySeconds:
              n.startResponseSendDelaySeconds != null ? Number(n.startResponseSendDelaySeconds) : undefined,
            startMaxInactivitySeconds:
              n.startMaxInactivitySeconds != null ? Number(n.startMaxInactivitySeconds) : undefined,
            startResponseSendDelayEnabled:
              n.startResponseSendDelayEnabled != null
                ? Boolean(n.startResponseSendDelayEnabled)
                : undefined,
            startMaxInactivityEnabled:
              n.startMaxInactivityEnabled != null
                ? Boolean(n.startMaxInactivityEnabled)
                : undefined,
          },
          draggable: true,
        }));
        const mappedEdges: Edge[] = loadedEdges.map((e: any) => {
          const source = String(e.source);
          const target = String(e.target);
          const sourceHandle = e.sourceHandle || (source === 'start' ? 'start-out' : undefined);
          const targetHandle =
            e.targetHandle || (target !== 'start' ? 'action-in' : undefined);
          const fromStart = source === 'start';
          return {
            id: String(e.id || genId('e')),
            source,
            target,
            sourceHandle,
            targetHandle,
            type: 'deletable',
            animated: true,
            style: {
              stroke: fromStart ? '#7c3aed' : '#6366f1',
              strokeWidth: 2,
            },
            label: e.label || undefined,
          };
        });
        setNodes(mappedNodes);
        let keptStartOut = false;
        const dedupedEdges = mappedEdges.filter((e) => {
          if (e.source !== 'start') return true;
          if (keptStartOut) return false;
          keptStartOut = true;
          return true;
        });
        setEdges(dedupedEdges);
        setSelectedNodeId(mappedNodes.find(n => n.id !== 'start')?.id || 'start');
      })
      .catch(() => {
        setNodes(initialNodes);
        setEdges(initialEdges);
        setSelectedNodeId('send-1');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.id]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return chatbots.filter(cb => {
      if (!showArchived && cb.archived) return false;
      if (activeTab === 'atendimento' && cb.mode !== 'atendimento') return false;
      if (activeTab === 'automacao' && cb.mode !== 'automacao') return false;
      if (!q) return true;
      return (
        cb.name.toLowerCase().includes(q) ||
        String(cb.team?.name || '').toLowerCase().includes(q) ||
        cb.channelType.toLowerCase().includes(q)
      );
    });
  }, [chatbots, showArchived, activeTab, query]);

  const handleCreate = async () => {
    const name = form.name.trim();
    if (!name) return;
    setCreateError('');
    setCreating(true);
    try {
      const res = await fetch(`${API_URL}/chat/chatbots`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description: form.description.trim() || undefined,
          channelType: form.channelType,
          mode: activeTab,
          teamId: form.teamId ? Number(form.teamId) : undefined,
          instanceIds: createSelectedInstances,
          agentIds: createSelectedAgents,
        }),
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          String(payload?.message || payload?.error || 'Falha ao criar chatbot'),
        );
      }

      setModalMode(null);
      setForm({ name: '', description: '', channelType: 'whatsapp', teamId: '' });
      setEditing(payload as ChatbotRow);
      await loadAll();
    } catch (err: any) {
      setCreateError(String(err?.message || 'Não foi possível salvar o chatbot.'));
    } finally {
      setCreating(false);
    }
  };

  const buildFlowPayload = useCallback(() => {
    return {
      nodes: nodes.map((n) => ({
        id: n.id,
        type: n.data.blockType,
        actionId: n.data.actionId,
        settings: n.data.settings,
        label: n.data.label,
        message: n.data.message,
        items: n.data.items,
        waitSeconds: n.data.waitSeconds,
        conditionText: n.data.conditionText,
        startWaitLimitSeconds: n.data.startWaitLimitSeconds,
        startToleranceSeconds: n.data.startToleranceSeconds,
        startResponseSendDelaySeconds: n.data.startResponseSendDelaySeconds,
        startMaxInactivitySeconds: n.data.startMaxInactivitySeconds,
        startResponseSendDelayEnabled: n.data.startResponseSendDelayEnabled,
        startMaxInactivityEnabled: n.data.startMaxInactivityEnabled,
        position: n.position,
      })),
      edges,
    };
  }, [edges, nodes]);

  const saveFlowDraft = async () => {
    if (!editing) return;
    setSavingDraft(true);
    try {
      await fetch(`${API_URL}/chat/chatbots/${editing.id}/flow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ flow: buildFlowPayload() }),
      });
      await loadAll();
    } finally {
      setSavingDraft(false);
    }
  };

  const publishFlow = async () => {
    if (!editing) return;
    setPublishingFlow(true);
    try {
      // Publicar sempre usa o draft atual do editor.
      await fetch(`${API_URL}/chat/chatbots/${editing.id}/flow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ flow: buildFlowPayload() }),
      });
      await fetch(`${API_URL}/chat/chatbots/${editing.id}/publish`, { method: 'POST' });
      await loadAll();
    } finally {
      setPublishingFlow(false);
    }
  };

  const onConnect = useCallback(
    (params: Edge | Connection) => {
      setEdges((eds) => {
        const src = String(params.source ?? '');
        const nextBase = src === 'start' ? eds.filter((e) => e.source !== 'start') : eds;
        const fromStart = src === 'start';
        const stroke = fromStart ? '#7c3aed' : '#64748b';
        return addEdge(
          {
            ...params,
            id: genId('e'),
            type: 'deletable',
            animated: true,
            sourceHandle: params.sourceHandle || (fromStart ? 'start-out' : undefined),
            targetHandle: params.targetHandle || (params.target !== 'start' ? 'action-in' : undefined),
            style: { stroke, strokeWidth: fromStart ? 2 : 1.85 },
          },
          nextBase,
        );
      });
    },
    [setEdges],
  );

  const selectedNode = nodes.find(n => n.id === selectedNodeId) || null;
  const startSettingsNode =
    nodes.find((n) => n.id === startSettingsNodeId) || null;

  if (editing) {
    return (
      <div className="h-full bg-[#f8fafc] rounded-xl border border-slate-200 overflow-hidden">
        <div className="h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between">
          <button
            className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-900"
            onClick={() => setEditing(null)}
          >
            <ArrowLeft className="w-4 h-4" /> Voltar
          </button>
          <div className="text-sm font-bold text-slate-700">{editing.name}</div>
          <div className="flex items-center gap-2">
            <button
              onClick={saveFlowDraft}
              disabled={savingDraft || publishingFlow}
              className="inline-flex items-center gap-2 px-4 h-9 bg-white text-indigo-600 border border-indigo-200 rounded-full text-sm font-semibold hover:bg-indigo-50 disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> {savingDraft ? 'Salvando...' : 'Salvar alterações'}
            </button>
            <button
              onClick={publishFlow}
              disabled={publishingFlow || savingDraft}
              className="inline-flex items-center gap-2 px-4 h-9 bg-indigo-600 text-white rounded-full text-sm font-bold hover:bg-indigo-700 disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> {publishingFlow ? 'Publicando...' : 'Publicar'}
            </button>
          </div>
        </div>

        <div className="h-[calc(100%-56px)] flex min-h-0 relative">
          <div className="flex-1 min-h-0 relative">
            <ReactFlow
              nodes={visualNodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_, n) => setSelectedNodeId(n.id)}
              fitView
              className="bg-slate-50/90"
              defaultEdgeOptions={{ type: 'deletable', animated: true, style: { stroke: '#64748b', strokeWidth: 1.85 } }}
            >
              <MiniMap
                zoomable
                pannable
                className="!bg-white/90 !border !border-slate-200 !rounded-lg !shadow-md"
                position="bottom-left"
              />
              <Controls />
              <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#cbd5e1" />
            </ReactFlow>
            {!propertySidebarOpen && (
              <button
                type="button"
                title="Abrir propriedades"
                onClick={() => setPropertySidebarOpen(true)}
                className="absolute bottom-4 right-4 z-10 px-3 py-2 rounded-full bg-white border border-slate-200 shadow-md text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Propriedades
              </button>
            )}
          </div>

          {propertySidebarOpen && (
            <NodePropertySidebar
              node={selectedNode}
              onClose={() => setPropertySidebarOpen(false)}
              onPatch={patchNodeData}
              onPatchSettings={patchNodeSettings}
            />
          )}

          {actionsPanelOpen && (
            <aside className="w-[370px] border-l border-slate-200 bg-[#f8fafc] min-h-0 overflow-auto">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
                <div className="text-[26px] leading-none font-semibold text-[#111827] tracking-tight">
                  Ações disponíveis
                </div>
                <button
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  onClick={() => setActionsPanelOpen(false)}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {ACTION_CATALOG.map(section => (
                <div key={section.section} className="border-b border-slate-200">
                  <div className="px-5 py-3 text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wide">
                    {section.section}
                  </div>
                  <div className="bg-white">
                    {section.items.map((item, itemIdx) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={`${section.section}-${item.actionId}-${itemIdx}-${item.label}`}
                          className="w-full px-5 py-3 text-left text-[15px] text-[#1f2937] hover:bg-slate-50 border-t border-slate-100 flex items-center gap-3"
                          onClick={() => {
                            const sourceId = actionSourceNodeId || selectedNodeId || 'start';
                            if (item.actionId === 'send_template' || item.actionId === 'send_menu') {
                              const isMenu = item.actionId === 'send_menu';
                              const menuData = isMenu
                                ? parseMenuPreview('Qual setor você quer falar?\nOpção 1\nOpção 2\nOpção 3')
                                : null;
                              setMessageEditorSourceNodeId(sourceId);
                              setMessageEditorItemId(null);
                              setMessageEditorBlockType(isMenu ? 'send_menu' : 'send_message');
                              setMessageEditorType('text');
                              setMessageEditorText(
                                isMenu ? menuData?.prompt || 'Qual setor você quer falar?' : '',
                              );
                              setMenuEditorOptions(
                                isMenu ? menuData?.options || ['Opção 1', 'Opção 2', 'Opção 3'] : ['Opção 1', 'Opção 2', 'Opção 3'],
                              );
                              setMenuEditorKind('list');
                              setMenuEditorFooter('');
                              setEmojiPickerOpen(false);
                              setMessageEditorOpen(true);
                              setActionsPanelOpen(false);
                              return;
                            }
                            addActionFromSource(sourceId, item.actionId, item.label);
                          }}
                        >
                          <span
                            className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${item.iconBgClass} ${item.iconClass}`}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <span className="flex-1">{item.label}</span>
                          {item.badge && (
                            <span className="text-[10px] font-bold bg-indigo-600 text-white px-2 py-0.5 rounded-full">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </aside>
          )}

          {messageEditorOpen && (
            <aside className="w-[370px] border-l border-slate-200 bg-[#f8fafc] min-h-0 overflow-auto relative">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
                <div className="text-[22px] leading-none font-semibold text-[#111827] tracking-tight">
                  {messageEditorBlockType === 'send_menu' ? 'Enviar menu' : 'Enviar mensagem'}
                </div>
                <button
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  onClick={() => {
                    setMessageEditorOpen(false);
                    setMessageEditorItemId(null);
                    setVariablePickerOpen(false);
                    setEmojiPickerOpen(false);
                  }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {messageEditorBlockType === 'send_menu' ? (
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Selecione o tipo de menu:</label>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {[
                        { id: 'buttons', label: 'Botões' },
                        { id: 'list', label: 'Lista' },
                        { id: 'numeric', label: 'Numérica' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setMenuEditorKind(opt.id as 'buttons' | 'list' | 'numeric')}
                          className={`h-9 rounded-md border text-[13px] font-medium ${
                            menuEditorKind === opt.id
                              ? 'border-indigo-500 text-indigo-700 bg-indigo-50'
                              : 'border-slate-200 text-slate-700 bg-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Selecione o tipo da mensagem:</label>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {[
                        { id: 'text', label: 'Texto' },
                        { id: 'image', label: 'Imagem' },
                        { id: 'video', label: 'Vídeo' },
                        { id: 'audio', label: 'Áudio' },
                        { id: 'document', label: 'Documento' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setMessageEditorType(
                              opt.id as 'text' | 'image' | 'video' | 'audio' | 'document',
                            )
                          }
                          className={`h-9 rounded-md border text-[13px] font-medium ${
                            messageEditorType === opt.id
                              ? 'border-indigo-500 text-indigo-700 bg-indigo-50'
                              : 'border-slate-200 text-slate-700 bg-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs font-semibold text-slate-700">Mensagem *</label>
                  <textarea
                    value={messageEditorText}
                    onChange={(e) => setMessageEditorText(e.target.value)}
                    placeholder="Digite aqui..."
                    className="mt-2 w-full min-h-[120px] border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                  />
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      className="h-7 px-2 rounded border border-slate-200 text-[11px] text-slate-600 bg-white"
                      onClick={() => {
                        setVariableTargetField('message');
                        setVariablePickerOpen((v) => !v);
                        setEmojiPickerOpen(false);
                      }}
                    >
                      {'{ }'} Inserir variável
                    </button>
                    <button
                      type="button"
                      className="h-7 w-7 rounded border border-slate-200 text-[12px] font-bold bg-white"
                      title="Negrito"
                      onClick={() => applyFormat('bold', 'message')}
                    >
                      B
                    </button>
                    <button
                      type="button"
                      className="h-7 w-7 rounded border border-slate-200 text-[12px] italic bg-white"
                      title="Itálico"
                      onClick={() => applyFormat('italic', 'message')}
                    >
                      I
                    </button>
                    <button
                      type="button"
                      className="h-7 w-7 rounded border border-slate-200 text-[12px] underline bg-white"
                      title="Sublinhado"
                      onClick={() => applyFormat('underline', 'message')}
                    >
                      U
                    </button>
                    <button
                      type="button"
                      className="h-7 w-7 rounded border border-slate-200 text-sm bg-white"
                      title="Inserir emoji"
                      onClick={() => setEmojiPickerOpen((v) => !v)}
                    >
                      🙂
                    </button>
                  </div>
                </div>

                {messageEditorBlockType === 'send_menu' && (
                  <>
                    <div>
                      <label className="text-xs font-semibold text-slate-700">Mensagem de rodapé</label>
                      <input
                        value={menuEditorFooter}
                        onChange={(e) => setMenuEditorFooter(e.target.value)}
                        placeholder="Texto opcional do rodapé"
                        className="mt-2 w-full h-10 border border-slate-200 rounded-lg px-3 text-sm bg-white"
                      />
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          className="h-7 px-2 rounded border border-slate-200 text-[11px] text-slate-600 bg-white"
                          onClick={() => {
                            setVariableTargetField('footer');
                            setVariablePickerOpen((v) => !v);
                            setEmojiPickerOpen(false);
                          }}
                        >
                          {'{ }'} Inserir variável
                        </button>
                        <button
                          type="button"
                          className="h-7 w-7 rounded border border-slate-200 text-[12px] font-bold bg-white"
                          title="Negrito"
                          onClick={() => applyFormat('bold', 'footer')}
                        >
                          B
                        </button>
                        <button
                          type="button"
                          className="h-7 w-7 rounded border border-slate-200 text-[12px] italic bg-white"
                          title="Itálico"
                          onClick={() => applyFormat('italic', 'footer')}
                        >
                          I
                        </button>
                        <button
                          type="button"
                          className="h-7 w-7 rounded border border-slate-200 text-[12px] underline bg-white"
                          title="Sublinhado"
                          onClick={() => applyFormat('underline', 'footer')}
                        >
                          U
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700">Opções</label>
                      <div className="mt-2 space-y-2">
                        {menuEditorOptions.map((opt, idx) => (
                          <div key={`menu-opt-${idx}`} className="flex items-center gap-2">
                            <button
                              type="button"
                              className={`h-9 px-3 rounded-md border text-[13px] flex-1 text-left ${
                                menuEditorKind === 'buttons'
                                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                                  : 'bg-white border-slate-200 text-slate-700'
                              }`}
                            >
                              {menuEditorKind === 'numeric' ? `${idx + 1}. ${opt || `Opção ${idx + 1}`}` : opt || `Opção ${idx + 1}`}
                            </button>
                            <button
                              type="button"
                              className="h-9 w-9 rounded-md border border-slate-200 text-slate-500 hover:text-rose-600"
                              title="Remover opção"
                              onClick={() =>
                                setMenuEditorOptions((prev) =>
                                  prev.length <= 1 ? prev : prev.filter((_, optionIndex) => optionIndex !== idx),
                                )
                              }
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="mt-2">
                        <button
                          type="button"
                          className="h-8 px-3 rounded-full border border-slate-200 bg-white text-[12px] text-indigo-600"
                          onClick={() => setMenuEditorOptions((prev) => [...prev, `Opção ${prev.length + 1}`])}
                        >
                          Adicionar opção
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {emojiPickerOpen && (
                <div className="absolute left-4 bottom-24 w-[240px] rounded-xl border border-slate-700 bg-[#121317] text-white shadow-2xl p-2 z-50">
                  <input
                    placeholder="Pesquisar"
                    className="w-full h-8 px-2 rounded bg-[#1b1d23] text-[12px] outline-none border border-[#2a2d36]"
                  />
                  <div className="mt-2 grid grid-cols-8 gap-1 text-lg">
                    {['😀','😁','😂','🤣','😊','😍','😘','😎','🤔','😢','😭','😡','👍','👎','🙏','👏','🔥','❤️','🎉','✅','😉','😅','😇','🤝','💬','📌','📞','💡','🤖','📢','📷','🎵'].map((em) => (
                      <button
                        key={em}
                        type="button"
                        className="h-7 rounded hover:bg-[#222632]"
                        onClick={() => setMessageEditorText((prev) => `${prev}${em}`)}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {variablePickerOpen && (
                <div className="absolute left-4 bottom-24 w-[300px] max-h-[360px] overflow-auto rounded-xl border border-slate-300 bg-white text-slate-700 shadow-2xl p-3 z-50">
                  <div className="text-xs font-semibold text-slate-600 mb-2">Variáveis</div>
                  <div className="space-y-3 text-[12px]">
                    <div>
                      <div className="font-semibold text-slate-500 mb-1">Contato</div>
                      <div className="flex flex-wrap gap-1">
                        {[
                          ['Nome', '{{contact.name}}'],
                          ['Primeiro Nome', '{{contact.first_name}}'],
                          ['Telefone', '{{contact.phone}}'],
                          ['Email', '{{contact.email}}'],
                          ['Instagram', '{{contact.instagram}}'],
                        ].map(([label, token]) => (
                          <button key={token} type="button" className="px-2 h-6 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100" onClick={() => insertVariable(token)}>
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-500 mb-1">Atendimento</div>
                      <div className="flex flex-wrap gap-1">
                        <button type="button" className="px-2 h-6 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100" onClick={() => insertVariable('{{attendance.protocol}}')}>
                          Protocolo do atendimento
                        </button>
                      </div>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-500 mb-1">Metadado</div>
                      <div className="flex flex-wrap gap-1">
                        <button type="button" className="px-2 h-6 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100" onClick={() => insertVariable('{{metadata.contact}}')}>
                          Metadado do contato
                        </button>
                        <button type="button" className="px-2 h-6 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100" onClick={() => insertVariable('{{metadata.attendance}}')}>
                          Metadado do atendimento
                        </button>
                      </div>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-500 mb-1">Datas</div>
                      <div className="flex flex-wrap gap-1">
                        <button type="button" className="px-2 h-6 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100" onClick={() => insertVariable('{{date.today}}')}>
                          Data atual
                        </button>
                        <button type="button" className="px-2 h-6 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100" onClick={() => insertVariable('{{time.now}}')}>
                          Hora atual
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="absolute bottom-0 left-0 right-0 border-t border-slate-200 bg-white px-4 py-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  className="px-4 h-9 rounded-full text-[13px] text-slate-600 border border-slate-200"
                  onClick={() => {
                    setMessageEditorOpen(false);
                    setMessageEditorItemId(null);
                    setVariablePickerOpen(false);
                    setEmojiPickerOpen(false);
                  }}
                >
                  Cancelar
                </button>
                {messageEditorItemId && (
                  <button
                    type="button"
                    className="px-4 h-9 rounded-full text-[13px] text-rose-600 border border-rose-200"
                    onClick={() => {
                      setNodes((prev) =>
                        prev.map((n) => {
                          if (n.id !== messageEditorSourceNodeId) return n;
                          const items = Array.isArray(n.data.items) ? n.data.items : [];
                          return {
                            ...n,
                            data: {
                              ...n.data,
                              items: items.filter((it) => it.id !== messageEditorItemId),
                            },
                          };
                        }),
                      );
                      setMessageEditorOpen(false);
                      setMessageEditorItemId(null);
                      setVariablePickerOpen(false);
                      setEmojiPickerOpen(false);
                    }}
                  >
                    Excluir
                  </button>
                )}
                <button
                  type="button"
                  className="px-4 h-9 rounded-full text-[13px] text-white bg-indigo-600 disabled:opacity-50"
                  disabled={
                    !messageEditorText.trim() ||
                    (messageEditorBlockType === 'send_menu' &&
                      menuEditorOptions.map((opt) => opt.trim()).filter(Boolean).length === 0)
                  }
                  onClick={() => {
                    const nextMessage =
                      messageEditorBlockType === 'send_menu'
                        ? serializeMenuMessage(messageEditorText, menuEditorOptions)
                        : messageEditorText.trim();
                    const nextLabel =
                      messageEditorBlockType === 'send_menu' ? 'Enviar menu' : 'Enviar mensagem';
                    const nextType: BlockType =
                      messageEditorBlockType === 'send_menu' ? 'send_menu' : 'send_message';

                    if (messageEditorItemId) {
                      patchNodeItem(messageEditorSourceNodeId, messageEditorItemId, {
                        label: nextLabel,
                        type: nextType,
                        message: nextMessage,
                        contentType:
                          messageEditorBlockType === 'send_menu' ? 'text' : messageEditorType,
                      });
                    } else {
                      if (messageEditorBlockType === 'send_menu') {
                        addMenuActionFromSource(messageEditorSourceNodeId, {
                          label: 'Enviar menu',
                          message: nextMessage,
                        });
                      } else {
                        addMessageActionFromSource(messageEditorSourceNodeId, {
                          label: 'Enviar mensagem',
                          message: nextMessage,
                          contentType: messageEditorType,
                        });
                      }
                    }
                    setMessageEditorOpen(false);
                    setMessageEditorItemId(null);
                    setVariablePickerOpen(false);
                    setEmojiPickerOpen(false);
                  }}
                >
                  Salvar
                </button>
              </div>
            </aside>
          )}

          {startSettingsOpen && startSettingsNode?.data && (
            <aside className="w-[370px] border-l border-slate-200 bg-[#f8fafc] min-h-0 overflow-auto">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
                <div className="text-[18px] leading-none font-semibold text-[#111827] tracking-tight">
                  Configuração geral do chatbot
                </div>
                <button
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  onClick={() => setStartSettingsOpen(false)}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {(() => {
                const d = startSettingsNode.data;
                const responseEnabled = d.startResponseSendDelayEnabled ?? true;
                const inactivityEnabled = d.startMaxInactivityEnabled ?? true;
                const switchBase =
                  'relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border transition-colors duration-200';

                return (
                  <div className="p-5 space-y-5">
                    <div className="rounded-lg border border-slate-200 bg-white p-3 text-[12px] text-slate-600">
                      Perguntas, menus e modelos de mensagens seguirão a configuração padrão definida abaixo.
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className={`${switchBase} ${
                            responseEnabled ? 'bg-indigo-500 border-indigo-500' : 'bg-slate-200 border-slate-300'
                          }`}
                          onClick={() =>
                            patchNodeData(startSettingsNodeId, {
                              startResponseSendDelayEnabled: !responseEnabled,
                            })
                          }
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
                              responseEnabled ? 'translate-x-4' : 'translate-x-0.5'
                            }`}
                          />
                        </button>
                        <label className="text-xs font-semibold text-slate-700">
                          Tempo de espera para envio da resposta
                        </label>
                      </div>
                      <p className="mt-2 text-[11px] text-slate-500">
                        Defina por quantos segundos o chatbot deve aguardar para responder.
                      </p>
                      {responseEnabled && (
                        <select
                          className="mt-2 w-full h-10 border border-slate-200 rounded-lg px-3 text-sm bg-white"
                          value={String(d.startResponseSendDelaySeconds ?? 1)}
                          onChange={(e) => {
                            patchNodeData(startSettingsNodeId, {
                              startResponseSendDelaySeconds: Number(e.target.value),
                            });
                          }}
                        >
                          {START_SECONDS_OPTIONS.map((v) => (
                            <option key={v} value={v}>
                              {v} {v === 1 ? 'segundo' : 'segundos'}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className={`${switchBase} ${
                            inactivityEnabled ? 'bg-indigo-500 border-indigo-500' : 'bg-slate-200 border-slate-300'
                          }`}
                          onClick={() =>
                            patchNodeData(startSettingsNodeId, {
                              startMaxInactivityEnabled: !inactivityEnabled,
                            })
                          }
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
                              inactivityEnabled ? 'translate-x-4' : 'translate-x-0.5'
                            }`}
                          />
                        </button>
                        <label className="text-xs font-semibold text-slate-700">
                          Tempo máximo de inatividade
                        </label>
                      </div>
                      <p className="mt-2 text-[11px] text-slate-500">
                        Define por quanto tempo o chatbot pode ficar sem receber novas mensagens.
                      </p>
                      {inactivityEnabled && (
                        <>
                          <select
                            className="mt-2 w-full h-10 border border-slate-200 rounded-lg px-3 text-sm bg-white"
                            value={String(d.startMaxInactivitySeconds ?? 5 * 60)}
                            onChange={(e) => {
                              patchNodeData(startSettingsNodeId, {
                                startMaxInactivitySeconds: Number(e.target.value),
                              });
                            }}
                          >
                            {START_MAX_INACTIVITY_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="mt-2 text-[11px] text-indigo-600 hover:text-indigo-700"
                          >
                            Direcionar para fluxo alternativo ao atingir limite
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })()}
            </aside>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full bg-[#f8fafc] animate-in fade-in duration-500">
      <div className="w-80 bg-white border-r border-slate-200 flex flex-col shrink-0 hidden md:flex">
        <div className="p-6 border-b border-slate-100">
          <h2 className="text-2xl font-bold text-slate-800">Chatbots</h2>
        </div>
        <div className="flex-1 overflow-y-auto pt-4 flex flex-col gap-2">
          <button
            onClick={() => setActiveTab('atendimento')}
            className={`flex items-start gap-4 p-4 mx-2 rounded-xl text-left transition-all ${
              activeTab === 'atendimento'
                ? 'bg-indigo-50/50 border border-indigo-100 shadow-sm'
                : 'hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div
              className={`p-2 rounded-lg shrink-0 ${
                activeTab === 'atendimento'
                  ? 'bg-indigo-100/50 text-indigo-600'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[13px] font-bold mb-1">Chatbots para atendimento</div>
              <div className="text-[11px] text-slate-500 leading-relaxed">
                Acionados quando cliente entra em contato no canal.
              </div>
            </div>
          </button>

          <button
            onClick={() => setActiveTab('automacao')}
            className={`flex items-start gap-4 p-4 mx-2 rounded-xl text-left transition-all ${
              activeTab === 'automacao'
                ? 'bg-indigo-50/50 border border-indigo-100 shadow-sm'
                : 'hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div
              className={`p-2 rounded-lg shrink-0 ${
                activeTab === 'automacao'
                  ? 'bg-indigo-100/50 text-indigo-600'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              <Workflow className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[13px] font-bold mb-1">Chatbots para automação</div>
              <div className="text-[11px] text-slate-500 leading-relaxed">
                Fluxos automáticos para campanhas, API e sequências.
              </div>
            </div>
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-8 max-w-6xl mx-auto w-full">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-slate-800 tracking-tight">
              {activeTab === 'atendimento'
                ? 'Chatbots para atendimento'
                : 'Chatbots para automação'}
            </h1>
            <p className="text-[13px] text-slate-500 mt-1">
              Configure e publique chatbots no mesmo padrão do seu fluxo visual.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col">
            <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <h2 className="text-lg font-bold text-slate-800">Chatbots</h2>
                <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-500">
                  <input
                    type="checkbox"
                    checked={showArchived}
                    onChange={e => setShowArchived(e.target.checked)}
                  />
                  Arquivados
                </label>
              </div>
              <button
                onClick={async () => {
                  setModalMode('create');
                  setEditingBotId(null);
                  setForm({ name: '', description: '', channelType: 'whatsapp', teamId: '' });
                  setCreateSelectedInstances([]);
                  setCreateSelectedAgents([]);
                  try {
                    const [iRes, aRes] = await Promise.all([
                      fetch(`${API_URL}/chat/instances`),
                      fetch(`${API_URL}/chat/agents`),
                    ]);
                    setCreateInstances(await iRes.json().catch(() => []));
                    setCreateAgents(await aRes.json().catch(() => []));
                  } catch {}
                }}
                className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full text-[13px] font-bold shadow-sm transition-all ml-auto md:ml-0"
              >
                <Plus className="w-4 h-4 stroke-[3px]" /> Novo
              </button>
            </div>

            <div className="px-6 py-4">
              <div className="relative w-full max-w-md">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Search className="w-4 h-4 text-slate-400" />
                </div>
                <input
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  type="text"
                  placeholder="Pesquisar chatbot"
                  className="h-10 pl-10 pr-4 w-full border border-slate-200 rounded-lg text-[13px] text-slate-800 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/50 border-y border-slate-100">
                    <th className="px-6 py-4 text-[12px] font-semibold text-slate-500">Nome</th>
                    <th className="px-6 py-4 text-[12px] font-semibold text-slate-500 text-center">
                      Canal
                    </th>
                    <th className="px-6 py-4 text-[12px] font-semibold text-slate-500 text-center">
                      Equipe
                    </th>
                    <th className="px-6 py-4 text-[12px] font-semibold text-slate-500 text-center">
                      Status
                    </th>
                    <th className="px-6 py-4 text-[12px] font-semibold text-slate-500 text-right">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {!loading && filtered.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-[13px] text-slate-500">
                        Nenhum chatbot encontrado
                      </td>
                    </tr>
                  )}
                  {filtered.map(cb => (
                    <tr key={cb.id} className="border-t border-slate-100">
                      <td className="px-6 py-4">
                        <button
                          className="text-[13px] font-semibold text-indigo-700 hover:underline"
                          onClick={() => setEditing(cb)}
                        >
                          {cb.name}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-center text-[13px] text-slate-600">
                        {cb.channelType}
                      </td>
                      <td className="px-6 py-4 text-center text-[13px] text-slate-600">
                        {cb.team?.name || 'Geral'}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          cb.active
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${cb.active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                          {cb.active ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                            onClick={() => openEditInfoModal(cb)}
                            title="Configurações"
                          >
                            <Settings className="w-4 h-4" />
                          </button>
                          <button
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-indigo-600 hover:bg-indigo-50 transition-colors"
                            onClick={() => setEditing(cb)}
                            title="Editar fluxo"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors"
                            onClick={() => openDuplicateModal(cb)}
                            title="Duplicar"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          {cb.active ? (
                            <button
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-emerald-600 hover:bg-emerald-50 transition-colors"
                              onClick={() => deactivateBot(cb)}
                              title="Desativar"
                            >
                              <Square className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-amber-600 hover:bg-amber-50 transition-colors"
                              onClick={() => openActivateModal(cb)}
                              title="Ativar"
                            >
                              <Play className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-rose-500 hover:bg-rose-50 transition-colors"
                            onClick={() => setChatbotToDelete(cb)}
                            title="Excluir"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {activateBot && (
        <>
          <div className="fixed inset-0 bg-black/30 z-[110]" onClick={() => setActivateBot(null)} />
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <div className="w-full max-w-[520px] bg-white rounded-[24px] shadow-2xl border border-slate-100">
              <div className="px-6 py-5 border-b border-slate-50 flex items-center justify-between">
                <h3 className="text-[18px] font-bold text-slate-800">Ativar "{activateBot.name}"</h3>
                <button onClick={() => setActivateBot(null)} className="text-slate-400 hover:text-slate-600 bg-slate-50 p-1.5 rounded-full hover:bg-slate-100">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 space-y-5 max-h-[60vh] overflow-y-auto">
                <div>
                  <p className="text-sm font-bold text-slate-700 mb-3">Em quais instâncias este bot vai rodar?</p>
                  {activateInstances.length === 0 ? (
                    <p className="text-sm text-slate-400 italic">Nenhuma instância encontrada</p>
                  ) : (
                    <div className="space-y-2">
                      {activateInstances.map((inst: any) => {
                        const instId = inst.instanceId || inst.name || inst.id;
                        const checked = activateSelectedInstances.includes(String(instId));
                        return (
                          <label key={instId} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => setActivateSelectedInstances((prev) =>
                                checked ? prev.filter((x) => x !== String(instId)) : [...prev, String(instId)]
                              )}
                              className="w-4 h-4 accent-indigo-600"
                            />
                            <img src="/whatsapp.webp" alt="WhatsApp" className="w-5 h-5 object-contain" />
                            <span className="text-sm font-medium text-slate-700">{inst.name || instId}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-700 mb-3">Quais atendentes podem usar este bot?</p>
                  <p className="text-[11px] text-slate-400 mb-2">Se nenhum for selecionado, todos poderão usar.</p>
                  {activateAgents.length === 0 ? (
                    <p className="text-sm text-slate-400 italic">Nenhum atendente encontrado</p>
                  ) : (
                    <div className="space-y-2">
                      {activateAgents.map((ag: any) => {
                        const checked = activateSelectedAgents.includes(ag.id);
                        return (
                          <label key={ag.id} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => setActivateSelectedAgents((prev) =>
                                checked ? prev.filter((x) => x !== ag.id) : [...prev, ag.id]
                              )}
                              className="w-4 h-4 accent-indigo-600"
                            />
                            <span className="text-sm font-medium text-slate-700">{ag.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
              <div className="px-6 py-4 border-t border-slate-100 flex gap-3">
                <button onClick={() => setActivateBot(null)} className="flex-1 py-3 text-[15px] font-bold text-slate-500 bg-slate-50 rounded-2xl">Cancelar</button>
                <button onClick={saveActivate} disabled={activateSaving} className="flex-[2] py-3 bg-emerald-600 text-white rounded-2xl text-[15px] font-bold hover:bg-emerald-700 shadow-lg disabled:opacity-60">
                  {activateSaving ? 'Salvando...' : 'Ativar'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {duplicateBot && (
        <>
          <div className="fixed inset-0 bg-black/30 z-[110]" onClick={() => setDuplicateBot(null)} />
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <div className="w-full max-w-[520px] bg-white rounded-[24px] shadow-2xl border border-slate-100">
              <div className="px-6 py-5 border-b border-slate-50 flex items-center justify-between">
                <h3 className="text-[18px] font-bold text-slate-800">Duplicar Chatbot</h3>
                <button onClick={() => setDuplicateBot(null)} className="text-slate-400 hover:text-slate-600 bg-slate-50 p-1.5 rounded-full hover:bg-slate-100">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 space-y-5 max-h-[60vh] overflow-y-auto">
                <div>
                  <label className="text-sm font-bold text-slate-700">Nome do novo chatbot</label>
                  <input
                    value={duplicateName}
                    onChange={(e) => setDuplicateName(e.target.value)}
                    className="mt-2 w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm"
                  />
                </div>
                <div>
                  <label className="text-sm font-bold text-slate-700">Descrição</label>
                  <textarea
                    value={duplicateDescription}
                    onChange={(e) => setDuplicateDescription(e.target.value)}
                    placeholder="Descreva brevemente o que este chatbot faz..."
                    rows={2}
                    className="mt-2 w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm resize-none"
                  />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-700 mb-3">Instâncias</p>
                  <div className="space-y-2">
                    {activateInstances.map((inst: any) => {
                      const instId = inst.instanceId || inst.name || inst.id;
                      const checked = duplicateSelectedInstances.includes(String(instId));
                      return (
                        <label key={instId} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => setDuplicateSelectedInstances((prev) =>
                              checked ? prev.filter((x) => x !== String(instId)) : [...prev, String(instId)]
                            )}
                            className="w-4 h-4 accent-indigo-600"
                          />
                          <img src="/whatsapp.webp" alt="WhatsApp" className="w-5 h-5 object-contain" />
                          <span className="text-sm font-medium text-slate-700">{inst.name || instId}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-700 mb-3">Atendentes</p>
                  <div className="space-y-2">
                    {activateAgents.map((ag: any) => {
                      const checked = duplicateSelectedAgents.includes(ag.id);
                      return (
                        <label key={ag.id} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => setDuplicateSelectedAgents((prev) =>
                              checked ? prev.filter((x) => x !== ag.id) : [...prev, ag.id]
                            )}
                            className="w-4 h-4 accent-indigo-600"
                          />
                          <span className="text-sm font-medium text-slate-700">{ag.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="px-6 py-4 border-t border-slate-100 flex gap-3">
                <button onClick={() => setDuplicateBot(null)} className="flex-1 py-3 text-[15px] font-bold text-slate-500 bg-slate-50 rounded-2xl">Cancelar</button>
                <button onClick={saveDuplicate} disabled={duplicateSaving || !duplicateName.trim()} className="flex-[2] py-3 bg-indigo-600 text-white rounded-2xl text-[15px] font-bold hover:bg-indigo-700 shadow-lg disabled:opacity-60">
                  {duplicateSaving ? 'Duplicando...' : 'Duplicar'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {modalMode && (
        <>
          <div className="fixed inset-0 bg-black/30 z-[110]" onClick={() => { setModalMode(null); setCreateError(''); }} />
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <div className="w-full max-w-[560px] bg-white rounded-[24px] shadow-2xl border border-slate-100">
              <div className="px-6 py-5 border-b border-slate-50 flex items-center justify-between">
                <h3 className="text-[18px] font-bold text-slate-800">
                  {modalMode === 'edit' ? 'Editar Informações' : 'Criar chatbot de atendimento'}
                </h3>
                <button onClick={() => { setModalMode(null); setCreateError(''); }} className="text-slate-400 hover:text-slate-600 bg-slate-50 p-1.5 rounded-full hover:bg-slate-100">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 space-y-5 max-h-[60vh] overflow-y-auto">
                <div>
                  <label className="text-sm font-bold text-slate-700">Nome do chatbot *</label>
                  <input
                    value={form.name}
                    onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Ex: Atendimento inicial"
                    className="mt-2 w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm"
                  />
                </div>
                <div>
                  <label className="text-sm font-bold text-slate-700">Descrição</label>
                  <textarea
                    value={form.description}
                    onChange={e => setForm(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Descreva brevemente o que este chatbot faz..."
                    rows={2}
                    className="mt-2 w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm resize-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-bold text-slate-700">Canal</label>
                    <select
                      value={form.channelType}
                      onChange={e => setForm(prev => ({ ...prev, channelType: e.target.value }))}
                      className="mt-2 w-full h-10 border border-slate-200 rounded-xl px-3 text-sm bg-white"
                    >
                      <option value="whatsapp">WhatsApp</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-bold text-slate-700">Equipe</label>
                    <select
                      value={form.teamId}
                      onChange={e => setForm(prev => ({ ...prev, teamId: e.target.value }))}
                      className="mt-2 w-full h-10 border border-slate-200 rounded-xl px-3 text-sm bg-white"
                    >
                      <option value="">Geral</option>
                      {teams.map(t => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-700 mb-3">Instâncias</p>
                  {createInstances.length === 0 ? (
                    <p className="text-sm text-slate-400 italic">Nenhuma instância encontrada</p>
                  ) : (
                    <div className="space-y-2">
                      {createInstances.map((inst: any) => {
                        const instId = inst.instanceId || inst.name || inst.id;
                        const checked = createSelectedInstances.includes(String(instId));
                        return (
                          <label key={instId} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors">
                            <input type="checkbox" checked={checked} onChange={() => setCreateSelectedInstances(prev => checked ? prev.filter(x => x !== String(instId)) : [...prev, String(instId)])} className="w-4 h-4 accent-indigo-600" />
                            <img src="/whatsapp.webp" alt="WhatsApp" className="w-5 h-5 object-contain" />
                            <span className="text-sm font-medium text-slate-700">{inst.name || instId}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-700 mb-3">Atendentes</p>
                  <p className="text-[11px] text-slate-400 mb-2">Se nenhum for selecionado, todos poderão usar.</p>
                  {createAgents.length === 0 ? (
                    <p className="text-sm text-slate-400 italic">Nenhum atendente encontrado</p>
                  ) : (
                    <div className="space-y-2">
                      {createAgents.map((ag: any) => {
                        const checked = createSelectedAgents.includes(ag.id);
                        return (
                          <label key={ag.id} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors">
                            <input type="checkbox" checked={checked} onChange={() => setCreateSelectedAgents(prev => checked ? prev.filter(x => x !== ag.id) : [...prev, ag.id])} className="w-4 h-4 accent-indigo-600" />
                            <span className="text-sm font-medium text-slate-700">{ag.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
                {createError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                    {createError}
                  </div>
                )}
              </div>
              <div className="px-6 py-4 border-t border-slate-100 flex gap-3">
                <button onClick={() => { setModalMode(null); setCreateError(''); }} className="flex-1 py-3 text-[15px] font-bold text-slate-500 bg-slate-50 rounded-2xl">Cancelar</button>
                <button
                  onClick={modalMode === 'edit' ? handleSaveBotInfo : handleCreate}
                  disabled={creating || !form.name.trim()}
                  className="flex-[2] py-3 bg-indigo-600 text-white rounded-2xl text-[15px] font-bold hover:bg-indigo-700 shadow-lg disabled:opacity-60"
                >
                  {creating
                    ? 'Salvando...'
                    : modalMode === 'edit'
                      ? 'Salvar Alterações'
                      : 'Criar Chatbot'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {chatbotToDelete && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[400] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-800 mb-2">Excluir Chatbot?</h3>
            <p className="text-sm text-slate-600 mb-6">
              Tem certeza que deseja excluir o chatbot <strong>"{chatbotToDelete.name}"</strong>? Esta ação não pode ser desfeita.
            </p>
            <div className="flex gap-3">
              <button
                className="flex-1 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors"
                onClick={() => setChatbotToDelete(null)}
                disabled={isDeleting}
              >
                Cancelar
              </button>
              <button
                className="flex-1 py-2.5 bg-rose-600 text-white rounded-xl font-bold hover:bg-rose-700 transition-colors disabled:opacity-50"
                onClick={confirmDeleteBot}
                disabled={isDeleting}
              >
                {isDeleting ? 'Excluindo...' : 'Excluir'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export const Chatbots = () => (
  <ReactFlowProvider>
    <ChatbotsInner />
  </ReactFlowProvider>
);

