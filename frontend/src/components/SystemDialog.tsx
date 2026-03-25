import { X } from 'lucide-react';

type SystemDialogProps = {
  open: boolean;
  variant?: 'confirm' | 'alert';
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'danger';
  /** Confirm: chamado ao clicar no botão principal (o pai fecha o modal após a ação). */
  onConfirm?: () => void | Promise<void>;
  onClose: () => void;
};

/**
 * Modal alinhado ao visual do CRM (indigo / slate / acentos verde WhatsApp onde fizer sentido).
 */
export function SystemDialog({
  open,
  variant = 'alert',
  title,
  description,
  confirmLabel = 'OK',
  cancelLabel = 'Cancelar',
  confirmVariant = 'primary',
  onConfirm,
  onClose,
}: SystemDialogProps) {
  if (!open) return null;

  const confirmBtn =
    confirmVariant === 'danger'
      ? 'bg-rose-500 hover:bg-rose-600 text-white'
      : 'bg-indigo-600 hover:bg-indigo-700 text-white';

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="system-dialog-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-indigo-900/10 animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-2">
          <h2 id="system-dialog-title" className="text-lg font-semibold text-slate-900 pr-6">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="px-5 pb-5 text-[14px] text-slate-600 leading-relaxed whitespace-pre-wrap">
          {description}
        </p>
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-4 bg-slate-50/80 rounded-b-2xl">
          {variant === 'confirm' && (
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl text-[14px] font-medium text-slate-600 hover:bg-white border border-transparent hover:border-slate-200 transition-colors"
            >
              {cancelLabel}
            </button>
          )}
          {variant === 'alert' ? (
            <button
              type="button"
              onClick={onClose}
              className={`h-10 px-5 rounded-xl text-[14px] font-semibold shadow-sm transition-colors ${confirmBtn}`}
            >
              {confirmLabel}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onConfirm?.()}
              className={`h-10 px-5 rounded-xl text-[14px] font-semibold shadow-sm transition-colors ${confirmBtn}`}
            >
              {confirmLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
