import { ArrowLeft } from 'lucide-react';
import { MessageTemplateEditor } from '../components/message-templates/MessageTemplateEditor';

type MessageTemplateEditPageProps = {
  templateId: number;
  onBack: () => void;
  onSaved?: () => void;
};

/**
 * Tela dedicada à edição de um modelo (equivalente a /settings/templates/edit/:id no app por views).
 */
export function MessageTemplateEditPage({ templateId, onBack, onSaved }: MessageTemplateEditPageProps) {
  return (
    <div className="flex flex-col h-full bg-white relative animate-in fade-in duration-300 overflow-hidden">
      <div className="px-8 py-5 shrink-0 border-b border-slate-100 flex items-center gap-4 bg-white">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
          aria-label="Voltar para lista"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-xl font-black text-slate-800 tracking-tight">Editar modelo</h1>
          <p className="text-[13px] text-slate-500 font-medium">ID #{templateId}</p>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col px-6 py-4 overflow-hidden">
        <MessageTemplateEditor templateId={templateId} onSaved={onSaved} />
      </div>
    </div>
  );
}
