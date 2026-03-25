import { useEffect, useState, type FormEvent } from 'react';
import {
  Search,
  FileDown,
  Plus,
  X,
  Trash2,
  Mail,
  CheckSquare,
  User,
  NotebookText,
  Tag,
} from 'lucide-react';
import { API_URL } from '../config';
import { normalizeApiContactsList } from '../utils/apiContact';
import { useCRM } from '../context/CRMContext';
import { ContactAvatar } from '../components/ContactAvatar';
import { ContactInfoSidebar } from '../components/ContactInfoSidebar';
import { splitStoredPhoneToDdiAndNumber } from '../data/countryDdiOptions';
import { PhoneDdiField } from '../components/PhoneDdiField';

type ContactRow = {
  id: number;
  name: string;
  phone: string;
  profilePicUrl?: string | null;
  pushName?: string | null;
  email?: string | null;
  instagram?: string | null;
  notesInternal?: string | null;
  tags?: { text: string; color: string }[] | null;
};

export const Contacts = () => {
  const { activeChat } = useCRM();

  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [loading, setLoading] = useState(false);

  // Estados do Modal de Criação / Edição
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingContactId, setEditingContactId] = useState<number | null>(null);
  const [form, setForm] = useState({
    name: '',
    ddi: '+55',
    number: '',
    email: '',
    instagram: '',
    notesInternal: '',
    tagsRaw: '',
  });
  const [submitting, setSubmitting] = useState(false);

  // Estados de Exclusão e Alertas
  const [selectingForDelete, setSelectingForDelete] = useState(false);
  const [selectedContactIds, setSelectedContactIds] = useState<number[]>([]);
  const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState(false);
  const [contactToDelete, setContactToDelete] = useState<number | null>(null); // Exclusão individual
  const [deleting, setDeleting] = useState(false);
  const [alertModal, setAlertModal] = useState<{ title: string; message: string } | null>(null);

  /** Drawer lateral (mesmo componente da tela de Chat) */
  const [drawerContactId, setDrawerContactId] = useState<number | null>(null);

  const fetchContacts = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/chat/contacts`);
      const data = await res.json();
      setContacts(Array.isArray(data) ? (normalizeApiContactsList(data) as ContactRow[]) : []);
    } catch (e) {
      console.error('Failed to load contacts:', e);
      setContacts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  const splitPhoneForUi = (phone: string) => splitStoredPhoneToDdiAndNumber(phone);

  const formatBRPhone = (phone: string) => {
    const digits = String(phone || '').replace(/\D/g, '');
    if (digits.startsWith('55')) {
      const rest = digits.slice(2);
      if (rest.length >= 10) {
        const dd = rest.slice(0, 2);
        const local = rest.slice(2);
        const last4 = local.slice(-4);
        const mid = local.slice(0, -4);
        if (!mid || !last4) return phone;
        return `(${dd}) ${mid}-${last4}`;
      }
    }
    return phone;
  };

  const openCreateModal = () => {
    setEditingContactId(null);
    const c = activeChat?.contact;
    if (c?.phone) {
      const { ddi, number } = splitPhoneForUi(c.phone);
      setForm({
        name: c.name || c.pushName || '',
        ddi,
        number,
        email: '',
        instagram: '',
        notesInternal: '',
        tagsRaw: '',
      });
    } else {
      setForm({ name: '', ddi: '+55', number: '', email: '', instagram: '', notesInternal: '', tagsRaw: '' });
    }
    setIsCreateModalOpen(true);
  };

  const handleSaveContact = async (e: FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const numberDigits = String(form.number || '').replace(/\D/g, '');
    if (!name || !numberDigits) return;

    const ddiDigits = String(form.ddi || '+55').replace(/\D/g, '');
    const phoneFull = `${ddiDigits}${numberDigits}`;

    try {
      setSubmitting(true);
      
      const method = editingContactId ? 'PUT' : 'POST';
      const url = editingContactId 
        ? `${API_URL}/chat/contacts/${editingContactId}` 
        : `${API_URL}/chat/contacts`;

      const tags = form.tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => ({ text: t, color: 'bg-slate-500' }));

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone: phoneFull,
          email: form.email.trim() || undefined,
          instagram: form.instagram.trim() || undefined,
          notesInternal: form.notesInternal.trim() || undefined,
          tags,
        }),
      });

      if (!res.ok) throw new Error('Failed to save contact');

      setIsCreateModalOpen(false);
      setForm({ name: '', ddi: '+55', number: '', email: '', instagram: '', notesInternal: '', tagsRaw: '' });
      
      await fetchContacts();
    } catch (e2) {
      setAlertModal({
        title: 'Erro ao salvar',
        message: 'Ocorreu um erro ao tentar salvar o contato. Verifique sua conexão e tente novamente.'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModalForContact = (c: ContactRow) => {
    setEditingContactId(c.id);
    const { ddi, number } = splitPhoneForUi(c.phone);
    setForm({
      name: c.name || '',
      ddi,
      number,
      email: c.email || '',
      instagram: c.instagram || '',
      notesInternal: c.notesInternal || '',
      tagsRaw: (c.tags || []).map((t: any) => typeof t === 'string' ? t : t.text).join(', '),
    });
    setIsCreateModalOpen(true);
  };

  // Exclusão Individual Controlada
  const confirmDeleteIndividual = (id: number) => {
    setContactToDelete(id);
  };

  const executeDeleteIndividual = async () => {
    if (!contactToDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`${API_URL}/chat/contacts/${contactToDelete}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      setDrawerContactId(null);
      setContactToDelete(null);
      await fetchContacts();
    } catch (e) {
      setContactToDelete(null);
      setAlertModal({
        title: 'Erro ao excluir',
        message: 'Não foi possível excluir o contato. Pode haver mensagens ou conversas vinculadas a ele. Remova o histórico primeiro.'
      });
    } finally {
      setDeleting(false);
    }
  };

  // Exclusão em Massa Controlada
  const executeBulkDelete = async () => {
    if (selectedContactIds.length === 0) return;
    setDeleting(true);
    try {
      const res = await fetch(`${API_URL}/chat/contacts/bulk-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedContactIds }),
      });
      if (!res.ok) throw new Error('Failed to delete');
      
      setSelectedContactIds([]);
      setSelectingForDelete(false);
      setBulkDeleteModalOpen(false);
      await fetchContacts();
    } catch (e) {
      setBulkDeleteModalOpen(false);
      setAlertModal({
        title: 'Atenção',
        message: 'Não foi possível excluir alguns contatos. Verifique se eles possuem conversas em andamento ou histórico salvo.'
      });
    } finally {
      setDeleting(false);
    }
  };

  const toggleSelectContact = (id: number) => {
    setSelectedContactIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="relative mt-4">
    <div
      className={`max-w-[1400px] mx-auto py-8 px-6 animate-in fade-in duration-500 bg-white min-h-[calc(100vh-140px)] rounded-xl border border-slate-200 shadow-sm transition-[padding] duration-300 ease-out ${
        drawerContactId != null ? 'xl:pr-[420px]' : ''
      }`}
    >
      
      {/* Header Actions */}
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-black text-slate-900">Contatos</h1>
        
        <div className="flex items-center gap-3">
          {!selectingForDelete ? (
            <>
              <button 
                onClick={() => setSelectingForDelete(true)}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-full text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm"
              >
                <Trash2 className="w-4 h-4" />
                Selecionar para excluir
              </button>
              <button className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-full text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm">
                <FileDown className="w-4 h-4" />
                Exportar
              </button>
              <button
                onClick={openCreateModal}
                className="flex items-center gap-2 px-6 py-2 bg-indigo-600 border border-indigo-600 rounded-full text-sm font-semibold text-white hover:bg-indigo-700 transition-colors shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Novo
              </button>
            </>
          ) : (
            <div className="flex items-center gap-3 bg-rose-50 px-4 py-1.5 rounded-full border border-rose-100 animate-in slide-in-from-right-4 duration-300">
              <span className="text-sm font-bold text-rose-800 mr-2">
                {selectedContactIds.length} selecionados
              </span>
              <button 
                onClick={() => setBulkDeleteModalOpen(true)}
                disabled={selectedContactIds.length === 0}
                className="flex items-center gap-2 px-4 py-1.5 bg-rose-500 rounded-full text-sm font-semibold text-white hover:bg-rose-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                <Trash2 className="w-4 h-4" />
                Excluir
              </button>
              <button 
                onClick={() => {
                  setSelectingForDelete(false);
                  setSelectedContactIds([]);
                }}
                className="px-4 py-1.5 text-sm font-semibold text-slate-600 hover:text-slate-800 transition-colors"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Filters and Search */}
      <div className="flex items-center gap-6 mb-6">
        <div className="relative w-72">
          <input 
            type="text" 
            placeholder="Pesquisar" 
            className="w-full pl-4 pr-10 py-2 border border-slate-200 rounded-full text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
          />
          <Search className="w-4 h-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2" />
        </div>
      </div>

      {/* Data Table */}
      <div className="border border-slate-100 rounded-lg overflow-hidden flex flex-col">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              {selectingForDelete && (
                 <th className="py-4 px-4 text-center w-12">
                   <button 
                     onClick={() => setSelectedContactIds(contacts.map(c => c.id))}
                     className="text-slate-400 hover:text-indigo-600 transition-colors"
                   >
                     <CheckSquare className="w-5 h-5" />
                   </button>
                 </th>
              )}
              <th className={`py-4 px-6 text-xs font-semibold text-slate-500 ${!selectingForDelete ? 'w-16' : 'w-12'}`}></th>
              <th className="py-4 px-6 text-xs font-semibold text-slate-500">Nome</th>
              <th className="py-4 px-6 text-xs font-semibold text-slate-500">Telefone</th>
              <th className="py-4 px-6 text-xs font-semibold text-slate-500">Instagram</th>
              <th className="py-4 px-6 text-xs font-semibold text-slate-500">E-mail</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="py-10 px-6 text-sm text-slate-500 text-center" colSpan={6}>Carregando...</td>
              </tr>
            ) : contacts.length === 0 ? (
              <tr>
                <td className="py-10 px-6 text-sm text-slate-500 text-center" colSpan={6}>Nenhum contato encontrado.</td>
              </tr>
            ) : (
              contacts.map((c) => {
                const isSelected = selectedContactIds.includes(c.id);
                return (
                  <tr
                    key={c.id}
                    onClick={() => (selectingForDelete ? toggleSelectContact(c.id) : setDrawerContactId(c.id))}
                    className={`border-b border-slate-50 transition-colors cursor-pointer group ${
                      isSelected ? 'bg-indigo-50/50' : 'hover:bg-slate-50/50'
                    }`}
                  >
                    {selectingForDelete && (
                      <td className="py-4 px-4 text-center">
                        <div className={`w-5 h-5 mx-auto rounded border flex items-center justify-center transition-colors ${isSelected ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300 text-transparent group-hover:border-indigo-400'}`}>
                           ✓
                        </div>
                      </td>
                    )}
                    <td className="py-4 px-6">
                      <ContactAvatar name={c.name} url={c.profilePicUrl} contactId={c.id} size="xs" />
                    </td>
                    <td className="py-4 px-6 text-sm font-bold text-slate-700 group-hover:text-indigo-700 transition-colors">
                      {c.name}
                    </td>
                    <td className="py-4 px-6 text-sm text-slate-600">{formatBRPhone(c.phone)}</td>
                    <td className="py-4 px-6 text-sm text-slate-600">{c.instagram || '-'}</td>
                    <td className="py-4 px-6 text-sm text-slate-600">{c.email || '-'}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* --- MODAIS DO SISTEMA --- */}

      {/* Modal de Alerta Genérico */}
      {alertModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[300] flex items-center justify-center p-4">
           <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-in zoom-in-95 duration-200">
              <h3 className="text-lg font-bold text-slate-800 mb-2">{alertModal.title}</h3>
              <p className="text-slate-600 text-sm mb-6 leading-relaxed">{alertModal.message}</p>
              <div className="flex justify-end">
                 <button onClick={() => setAlertModal(null)} className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors shadow-sm">
                   Entendi
                 </button>
              </div>
           </div>
        </div>
      )}

      {/* Modal de Confirmação - Exclusão Individual */}
      {contactToDelete && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
           <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-in zoom-in-95 duration-200">
              <h3 className="text-lg font-bold text-slate-800 mb-2">Excluir Contato?</h3>
              <p className="text-slate-600 text-sm mb-6">
                Tem certeza que deseja excluir este contato definitivamente? Esta ação não pode ser desfeita.
              </p>
              <div className="flex gap-3">
                 <button onClick={() => setContactToDelete(null)} disabled={deleting} className="flex-1 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors">Cancelar</button>
                 <button onClick={executeDeleteIndividual} disabled={deleting} className="flex-1 py-2.5 bg-rose-600 text-white rounded-xl font-bold hover:bg-rose-700 transition-colors disabled:opacity-50">
                   {deleting ? 'Excluindo...' : 'Excluir'}
                 </button>
              </div>
           </div>
        </div>
      )}

      {/* Modal de Confirmação - Exclusão em Massa */}
      {bulkDeleteModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
           <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-in zoom-in-95 duration-200">
              <h3 className="text-lg font-bold text-slate-800 mb-2">Excluir {selectedContactIds.length} Contatos?</h3>
              <p className="text-slate-600 text-sm mb-6">
                Tem certeza que deseja excluir os contatos selecionados? Esta ação não pode ser desfeita.
              </p>
              <div className="flex gap-3">
                 <button onClick={() => setBulkDeleteModalOpen(false)} disabled={deleting} className="flex-1 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors">Cancelar</button>
                 <button onClick={executeBulkDelete} disabled={deleting} className="flex-1 py-2.5 bg-rose-600 text-white rounded-xl font-bold hover:bg-rose-700 transition-colors disabled:opacity-50">
                   {deleting ? 'Excluindo...' : 'Sim, Excluir'}
                 </button>
              </div>
           </div>
        </div>
      )}

      {/* Modal de Criação / Edição */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[150] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-[520px] rounded-[24px] shadow-2xl overflow-hidden border border-slate-100 animate-in zoom-in-95">
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-50">
              <h3 className="text-[18px] font-bold text-slate-800">
                {editingContactId ? 'Editar Contato' : 'Novo Contato'}
              </h3>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors bg-slate-50 p-1.5 rounded-full hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveContact} className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <User className="w-4 h-4 text-slate-400" /> Nome
                </label>
                <input
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                  placeholder="Ex: João da Silva"
                />
              </div>

              <PhoneDdiField
                ddi={form.ddi}
                onDdiChange={(next) => setForm((p) => ({ ...p, ddi: next }))}
                nationalDigits={String(form.number || '').replace(/\D/g, '')}
                onNationalDigitsChange={(digits) => setForm((p) => ({ ...p, number: digits }))}
                disabled={submitting}
              />

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-emerald-500" /> E-mail
                </label>
                <input
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <NotebookText className="w-4 h-4 text-amber-500" /> Notas internas
                </label>
                <textarea
                  value={form.notesInternal}
                  onChange={(e) => setForm((p) => ({ ...p, notesInternal: e.target.value }))}
                  className="w-full min-h-[100px] px-4 py-3 rounded-xl border border-slate-200 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-indigo-500" /> Etiquetas
                </label>
                <input
                  value={form.tagsRaw}
                  onChange={(e) => setForm((p) => ({ ...p, tagsRaw: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                  placeholder="Ex: VIP, Prioridade, Novo (separadas por vírgula)"
                />
                <p className="text-[11px] text-slate-400">Separe as etiquetas por vírgula.</p>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="flex-1 py-3 text-[15px] font-bold text-slate-500 hover:text-slate-700 bg-slate-50 rounded-2xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting || !form.name.trim() || !form.number}
                  className="flex-[2] py-3 bg-indigo-600 text-white rounded-2xl text-[15px] font-bold hover:bg-indigo-700 shadow-lg disabled:opacity-60 transition-all"
                >
                  {submitting ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>

    <ContactInfoSidebar
      open={drawerContactId != null}
      contactId={drawerContactId}
      onClose={() => setDrawerContactId(null)}
      onEdit={() => {
        const c = contacts.find((x) => x.id === drawerContactId);
        if (c) openEditModalForContact(c);
      }}
      onDelete={() => {
        if (drawerContactId != null) confirmDeleteIndividual(drawerContactId);
      }}
      onContactUpdated={() => void fetchContacts()}
      overlayZClass="z-[110]"
      zClass="z-[120]"
    />
    </div>
  );
};