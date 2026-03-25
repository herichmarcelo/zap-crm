import { X } from 'lucide-react';

type SystemModalProps = {
  open: boolean;
  variant: 'confirm' | 'alert';
  title: string;
  message: string;
  /** Texto do botão principal (confirmar ou OK) */
  confirmLabel?: string;
  cancelLabel?: string;
  /** Se true, botão principal em tom de alerta (ex.: excluir) */
  danger?: boolean;
  /** Sobrescreve classes do botão cancelar (variant confirm) */
  cancelClassName?: string;
  /** Sobrescreve classes do botão principal */
  confirmClassName?: string;
  /** Desabilita o botão principal (ex.: envio em andamento) */
  confirmDisabled?: boolean;
  cancelDisabled?: boolean;
  onClose: () => void;
  onConfirm?: () => void;
};

/**
 * Modal alinhado ao CRM (indigo / slate), substitui alert/confirm nativos.
 */
export function SystemModal({
  open,
  variant,
  title,
  message,
  confirmLabel = 'OK',
  cancelLabel = 'Cancelar',
  danger = false,
  cancelClassName,
  confirmClassName,
  confirmDisabled = false,
  cancelDisabled = false,
  onClose,
  onConfirm,
}: SystemModalProps) {
  if (!open) return null;

  const handlePrimary = () => {
    if (variant === 'confirm') {
      onConfirm?.();
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px]"
        onClick={variant === 'alert' ? onClose : undefined}
        aria-label="Fechar fundo"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="system-modal-title"
        className="relative w-full max-w-[420px] rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-indigo-500/10 overflow-hidden animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-2">
          <h3 id="system-modal-title" className="text-lg font-semibold text-slate-800 pr-2">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={variant === 'confirm' && cancelDisabled}
            className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:bg-violet-50 hover:text-violet-700 transition-colors disabled:opacity-40 disabled:pointer-events-none"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="px-6 pb-5 text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{message}</p>
        <div className="flex items-center justify-end gap-2 px-6 py-4 bg-gradient-to-r from-slate-50 to-violet-50/40 border-t border-slate-100">
          {variant === 'confirm' && (
            <button
              type="button"
              onClick={onClose}
              disabled={cancelDisabled}
              className={
                cancelClassName ??
                'h-10 px-4 rounded-full text-sm font-semibold text-slate-600 border border-slate-200 bg-white hover:bg-slate-50 transition-colors'
              }
            >
              {cancelLabel}
            </button>
          )}
          <button
            type="button"
            onClick={handlePrimary}
            disabled={confirmDisabled}
            className={
              confirmClassName ??
              `h-10 px-5 rounded-full text-sm font-semibold text-white shadow-sm transition-colors ${
                danger && variant === 'confirm'
                  ? 'bg-rose-500 hover:bg-rose-600 shadow-rose-500/20'
                  : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/25'
              }`
            }
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
