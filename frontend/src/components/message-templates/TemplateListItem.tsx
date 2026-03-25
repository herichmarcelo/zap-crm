import { Trash2 } from 'lucide-react';

export type TemplateListRow = {
  id: number;
  name: string;
  content: string;
  templateType: string;
  channelType: string;
  mediaType: string;
  updatedAt: string;
};

type TemplateListItemProps = {
  template: TemplateListRow;
  formatDate: (iso: string) => string;
  mediaLabel: (m: string) => string;
  onEdit: (id: number) => void;
  onDeleteClick: (template: TemplateListRow) => void;
};

/**
 * Linha clicável (hover slate) para editar; lixeira isolada à direita.
 */
export function TemplateListItem({
  template,
  formatDate,
  mediaLabel,
  onEdit,
  onDeleteClick,
}: TemplateListItemProps) {
  const t = template;
  return (
    <tr
      role="button"
      tabIndex={0}
      onClick={() => onEdit(t.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onEdit(t.id);
        }
      }}
      className="cursor-pointer hover:bg-slate-50 transition-all duration-200 ease-in-out outline-none"
    >
      <td className="px-4 py-3 font-semibold text-slate-800 max-w-[200px] truncate" title={t.name}>
        {t.name}
      </td>
      <td className="px-4 py-3 text-slate-600 hidden md:table-cell">{t.templateType}</td>
      <td className="px-4 py-3 text-slate-600 hidden lg:table-cell">{t.channelType}</td>
      <td className="px-4 py-3 text-slate-600 hidden sm:table-cell">{mediaLabel(t.mediaType)}</td>
      <td className="px-4 py-3 text-right text-slate-500 text-xs whitespace-nowrap">
        {formatDate(t.updatedAt)}
      </td>
      <td className="px-2 py-2 w-12 text-right align-middle" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => onDeleteClick(t)}
          className="inline-flex items-center justify-center p-2 rounded-lg text-slate-400 hover:text-red-600 transition-all"
          aria-label={`Apagar modelo ${t.name}`}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </td>
    </tr>
  );
}
