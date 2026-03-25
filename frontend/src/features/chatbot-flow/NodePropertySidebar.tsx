import { X } from 'lucide-react';
import type { BotFlowNode } from './flow-types';
import type { BotNodeData, MenuKind } from './types';
import { KANBAN_FUNNELS } from './kanban-funnels';
import { getActionMeta, resolveActionId } from './registry';
import { parseMenuPreview, serializeMenuMessage } from './menu-utils';

type Props = {
  node: BotFlowNode | null;
  onClose: () => void;
  onPatch: (nodeId: string, patch: Partial<BotNodeData>) => void;
  onPatchSettings: (nodeId: string, patch: Record<string, unknown>) => void;
};

export function NodePropertySidebar({ node, onClose, onPatch, onPatchSettings }: Props) {
  if (!node) {
    return (
      <aside className="w-[340px] border-l border-slate-200 bg-[#f8fafc] min-h-0 flex flex-col shrink-0">
        <div className="px-4 py-6 text-sm text-slate-500 text-center leading-relaxed">
          Selecione um bloco no fluxo para editar propriedades e integrações.
        </div>
      </aside>
    );
  }

  const d = node.data;
  const actionId = resolveActionId(d);
  const meta = getActionMeta(d);
  const title = meta?.label || d.label || 'Bloco';

  const settings = d.settings || {};

  return (
    <aside className="w-[340px] border-l border-slate-200 bg-white min-h-0 overflow-y-auto flex flex-col shrink-0 shadow-[inset_1px_0_0_#e2e8f0]">
      <div className="px-4 py-3 border-b border-slate-100 flex items-start justify-between gap-2 sticky top-0 bg-white z-10">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Propriedades</div>
          <h3 className="text-[16px] font-bold text-slate-800 leading-tight mt-0.5">{title}</h3>
          <div className="text-[11px] text-slate-400 font-mono mt-1">{actionId}</div>
        </div>
        <button
          type="button"
          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          onClick={onClose}
          aria-label="Fechar painel"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 space-y-5 pb-10">
        {d.blockType !== 'start' && (
          <label className="block">
            <span className="text-xs font-semibold text-slate-500">Nome exibido no fluxo</span>
            <input
              value={d.label}
              onChange={(e) => onPatch(node.id, { label: e.target.value })}
              className="mt-1 w-full h-10 border border-slate-200 rounded-xl px-3 text-sm"
            />
          </label>
        )}

        {(actionId === 'send_template' || actionId === 'send_message') && (
          <label className="block">
            <span className="text-xs font-semibold text-slate-500">Mensagem</span>
            <textarea
              value={d.message || ''}
              onChange={(e) => onPatch(node.id, { message: e.target.value })}
              className="mt-1 w-full min-h-[100px] border border-slate-200 rounded-xl px-3 py-2 text-sm"
            />
          </label>
        )}

        {actionId === 'ask_question' && (
          <label className="block">
            <span className="text-xs font-semibold text-slate-500">Pergunta</span>
            <textarea
              value={d.message || ''}
              onChange={(e) => onPatch(node.id, { message: e.target.value })}
              className="mt-1 w-full min-h-[88px] border border-slate-200 rounded-xl px-3 py-2 text-sm"
            />
          </label>
        )}

        {actionId === 'dynamic_question' && (
          <div className="rounded-xl border border-dashed border-indigo-200 bg-indigo-50/50 p-3 text-xs text-indigo-800">
            Pergunta dinâmica: use variáveis no texto da mensagem (ex.: dados do contato). Motor de runtime
            aplicará substituições.
          </div>
        )}

        {actionId === 'send_menu' && (
          <SendMenuFields nodeId={node.id} data={d} onPatch={onPatch} onPatchSettings={onPatchSettings} />
        )}

        {actionId === 'move_card' && (
          <label className="block">
            <span className="text-xs font-semibold text-slate-500">Mover para coluna (funil)</span>
            <select
              value={String(settings.targetKanbanColumn || 'in_progress')}
              onChange={(e) =>
                onPatchSettings(node.id, {
                  targetKanbanColumn: e.target.value,
                })
              }
              className="mt-1 w-full h-10 border border-slate-200 rounded-xl px-3 text-sm bg-white"
            >
              {KANBAN_FUNNELS.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.title}
                </option>
              ))}
            </select>
          </label>
        )}

        {(actionId === 'create_card' || actionId === 'update_card_fields') && (
          <label className="block">
            <span className="text-xs font-semibold text-slate-500">Notas / título (preview)</span>
            <input
              value={String(settings.boardHint || '')}
              onChange={(e) => onPatchSettings(node.id, { boardHint: e.target.value })}
              className="mt-1 w-full h-10 border border-slate-200 rounded-xl px-3 text-sm"
              placeholder="Ex.: Lead site — {{contact.name}}"
            />
          </label>
        )}

        {actionId === 'delay_seconds' && (
          <label className="block">
            <span className="text-xs font-semibold text-slate-500">Segundos</span>
            <input
              type="number"
              min={1}
              value={d.waitSeconds ?? (settings.delaySeconds as number) ?? 5}
              onChange={(e) => {
                const v = Number(e.target.value || 5);
                onPatch(node.id, { waitSeconds: v });
                onPatchSettings(node.id, { delaySeconds: v });
              }}
              className="mt-1 w-full h-10 border border-slate-200 rounded-xl px-3 text-sm"
            />
          </label>
        )}

        {actionId === 'wait_message' && (
          <label className="block">
            <span className="text-xs font-semibold text-slate-500">Timeout (segundos)</span>
            <input
              type="number"
              min={10}
              value={Number(settings.waitTimeoutSeconds ?? 300)}
              onChange={(e) =>
                onPatchSettings(node.id, { waitTimeoutSeconds: Number(e.target.value || 300) })
              }
              className="mt-1 w-full h-10 border border-slate-200 rounded-xl px-3 text-sm"
            />
          </label>
        )}

        {actionId === 'send_webhook' && (
          <>
            <label className="block">
              <span className="text-xs font-semibold text-slate-500">URL</span>
              <input
                value={String(settings.webhookUrl || '')}
                onChange={(e) => onPatchSettings(node.id, { webhookUrl: e.target.value })}
                className="mt-1 w-full h-10 border border-slate-200 rounded-xl px-3 text-sm font-mono text-[13px]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-500">Método</span>
              <select
                value={String(settings.webhookMethod || 'POST')}
                onChange={(e) =>
                  onPatchSettings(node.id, { webhookMethod: e.target.value as 'GET' | 'POST' })
                }
                className="mt-1 w-full h-10 border border-slate-200 rounded-xl px-3 text-sm bg-white"
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-500">Corpo JSON (mapeamento)</span>
              <textarea
                value={String(settings.webhookJsonMapping || '')}
                onChange={(e) => onPatchSettings(node.id, { webhookJsonMapping: e.target.value })}
                className="mt-1 w-full min-h-[140px] border border-slate-200 rounded-xl px-3 py-2 text-[12px] font-mono"
              />
            </label>
          </>
        )}

        {actionId === 'modify_metadata' && (
          <label className="block">
            <span className="text-xs font-semibold text-slate-500">JSON de metadados (merge)</span>
            <textarea
              value={String(settings.metadataPatchJson || '{}')}
              onChange={(e) => onPatchSettings(node.id, { metadataPatchJson: e.target.value })}
              className="mt-1 w-full min-h-[120px] border border-slate-200 rounded-xl px-3 py-2 text-[12px] font-mono"
            />
          </label>
        )}

        {(actionId === 'sequence_update' || actionId === 'tags_update') && (
          <div className="text-xs text-slate-500">
            Configure sequência/etiquetas no motor de automação (IDs e ações) — estrutura pronta em{' '}
            <span className="font-mono">settings</span>.
          </div>
        )}

        {(actionId === 'transfer_chat' || actionId === 'close_chat') && (
          <p className="text-xs text-slate-500 leading-relaxed">
            Este bloco executa transferência ou encerramento no runtime do conector WhatsApp. Ajustes finos
            ficam no painel do chatbot publicado.
          </p>
        )}

        {actionId === 'redirect_chatbot' && (
          <label className="block">
            <span className="text-xs font-semibold text-slate-500">ID do chatbot destino</span>
            <input
              value={String(settings.targetChatbotId || '')}
              onChange={(e) => onPatchSettings(node.id, { targetChatbotId: e.target.value })}
              className="mt-1 w-full h-10 border border-slate-200 rounded-xl px-3 text-sm"
            />
          </label>
        )}
      </div>
    </aside>
  );
}

function SendMenuFields({
  nodeId,
  data,
  onPatch,
  onPatchSettings,
}: {
  nodeId: string;
  data: BotNodeData;
  onPatch: (nodeId: string, patch: Partial<BotNodeData>) => void;
  onPatchSettings: (nodeId: string, patch: Record<string, unknown>) => void;
}) {
  const settings = data.settings || {};
  const kind = (settings.menuKind as MenuKind) || 'list';
  const parsed = parseMenuPreview(data.message);
  const options = Array.isArray(settings.menuOptions) && settings.menuOptions.length > 0
    ? (settings.menuOptions as string[])
    : parsed.options;

  const syncMessage = (prompt: string, opts: string[], menuKindOverride?: MenuKind) => {
    const mk = menuKindOverride ?? kind;
    onPatch(nodeId, { message: serializeMenuMessage(prompt, opts) });
    onPatchSettings(nodeId, { menuOptions: opts, menuKind: mk });
  };

  return (
    <>
      <div>
        <span className="text-xs font-semibold text-slate-500">Tipo de menu (WhatsApp)</span>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {(
            [
              ['buttons', 'Botões'],
              ['list', 'Lista nativa'],
              ['numeric', 'Numérica'],
            ] as const
          ).map(([v, lab]) => (
            <button
              key={v}
              type="button"
              onClick={() => {
                syncMessage(parsed.prompt, options, v as MenuKind);
              }}
              className={`py-2 px-1 rounded-xl text-[11px] font-semibold border transition-colors ${
                kind === v
                  ? 'border-pink-500 bg-pink-50 text-pink-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              {lab}
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="text-xs font-semibold text-slate-500">Texto / cabeçalho</span>
        <textarea
          value={parsed.prompt}
          onChange={(e) => syncMessage(e.target.value, options)}
          className="mt-1 w-full min-h-[72px] border border-slate-200 rounded-xl px-3 py-2 text-sm"
        />
      </label>

      <div>
        <span className="text-xs font-semibold text-slate-500">Opções (uma por linha — gera handles)</span>
        <textarea
          value={options.join('\n')}
          onChange={(e) => {
            const opts = e.target.value
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean);
            syncMessage(parsed.prompt, opts.length ? opts : ['Opção 1']);
          }}
          className="mt-1 w-full min-h-[100px] border border-slate-200 rounded-xl px-3 py-2 text-sm"
        />
      </div>

      {kind === 'buttons' && (
        <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-2 py-1.5">
          WhatsApp permite até 3 botões de resposta rápida. Ajuste a lista acima.
        </p>
      )}
    </>
  );
}
