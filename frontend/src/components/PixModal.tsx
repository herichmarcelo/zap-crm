import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getPixReceiverDefaults } from '../config';

/** Mint do layout (referência print). */
const MINT = '#00C28B';
const NAVY = '#2D3748';

const LS_NAME = 'neozap_pix_recipient_name';
const LS_KEY = 'neozap_pix_key';
const LS_KEYTYPE = 'neozap_pix_key_type';
const DEFAULT_BENEFICIARY = 'NeoZap';

export type PixModalSubmitPayload = {
  amount: number;
  description: string;
  recipientName: string;
  key: string;
  keyType: string;
  footer: string;
};

type PixModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: PixModalSubmitPayload) => Promise<boolean | void>;
  isSubmitting?: boolean;
  error?: string | null;
};

function parseAmountBr(raw: string): number {
  const s = String(raw ?? '').trim().replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : NaN;
}

const inputClass =
  'w-full rounded-xl px-4 py-3 text-[15px] text-[#2D3748] placeholder:text-slate-400 bg-white border border-slate-200 outline-none transition-shadow focus:ring-2 focus:ring-[#00C28B]/25 focus:border-[#00C28B]/50 disabled:opacity-60';

const labelClass = 'block text-sm font-semibold mb-1.5 text-[#2D3748]';

export function PixModal({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting = false,
  error = null,
}: PixModalProps) {
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [recipientName, setRecipientName] = useState(DEFAULT_BENEFICIARY);
  const [pixKey, setPixKey] = useState('');
  const [keyType, setKeyType] = useState('CPF');
  useEffect(() => {
    if (!isOpen) return;
    try {
      setRecipientName(localStorage.getItem(LS_NAME) || DEFAULT_BENEFICIARY);
      setPixKey(localStorage.getItem(LS_KEY) || '');
      setKeyType(localStorage.getItem(LS_KEYTYPE) || 'CPF');
    } catch {
      /* ignore */
    }
    setAmount('');
    setDescription('');
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseAmountBr(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) return;
    const envPix = getPixReceiverDefaults();
    const name = recipientName.trim();
    const key = pixKey.trim();
    if (!(envPix?.name && envPix?.key) && (!name || !key)) return;

    const ok = await onSubmit({
      amount: numericAmount,
      description: description.trim(),
      recipientName: name,
      key,
      keyType: String(keyType).toUpperCase().trim(),
      footer: '',
    });
    if (ok === false) return;

    try {
      localStorage.setItem(LS_NAME, name);
      localStorage.setItem(LS_KEY, key);
      localStorage.setItem(LS_KEYTYPE, String(keyType).toUpperCase().trim());
    } catch {
      /* ignore */
    }

    setAmount('');
    setDescription('');
  };

  const parsed = parseAmountBr(amount);
  const envPix = getPixReceiverDefaults();
  const receiverOk =
    Boolean(envPix?.name && envPix?.key) ||
    (Boolean(recipientName.trim()) && Boolean(pixKey.trim()));
  const canSubmit =
    amount.trim() !== '' && receiverOk && !Number.isNaN(parsed) && parsed > 0;

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center bg-black/45 backdrop-blur-[2px] animate-in fade-in duration-200 p-4">
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-[420px] relative animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto border border-slate-200"
        style={{ color: NAVY }}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="absolute top-5 right-5 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors disabled:opacity-50 z-10"
          aria-label="Fechar"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Cabeçalho — logo PIX + título */}
        <div className="flex items-center gap-3 px-6 pt-6 pr-14 pb-2">
          <img src="/pix.png" alt="" className="w-11 h-11 object-contain shrink-0" />
          <h2 className="text-lg font-bold tracking-tight text-[#2D3748] leading-tight">
            Nova Cobrança PIX
          </h2>
        </div>

        {error ? (
          <div className="mx-6 mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(e)} className="px-6 pb-6 pt-4 space-y-5">
          {/* Valor — destaque menta + linha */}
          <div>
            <label
              className="block text-[11px] font-bold uppercase tracking-[0.12em] mb-2"
              style={{ color: '#64748b' }}
            >
              Valor da cobrança
            </label>
            <div
              className="border-b-2 pb-2 flex items-baseline gap-2"
              style={{ borderColor: MINT }}
            >
              <span
                className="text-2xl sm:text-3xl font-bold tabular-nums shrink-0"
                style={{ color: MINT }}
              >
                R$
              </span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                disabled={isSubmitting}
                value={amount}
                onChange={(e) => {
                  let v = e.target.value.replace(/[^\d,.]/g, '');
                  const parts = v.split(',');
                  if (parts.length > 2) v = parts[0] + ',' + parts.slice(1).join('');
                  setAmount(v);
                }}
                placeholder="0,00"
                className="flex-1 min-w-0 text-2xl sm:text-3xl font-bold bg-transparent border-0 outline-none tabular-nums placeholder:opacity-40 disabled:opacity-60"
                style={{ color: MINT }}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Descrição do item</label>
            <input
              type="text"
              disabled={isSubmitting}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Mensalidade Plano Pro"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Chave PIX</label>
            <input
              type="text"
              disabled={isSubmitting}
              value={pixKey}
              onChange={(e) => setPixKey(e.target.value)}
              placeholder="Cole a chave PIX do recebedor"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Tipo da chave</label>
            <select
              value={keyType}
              disabled={isSubmitting}
              onChange={(e) => setKeyType(e.target.value)}
              className={`${inputClass} cursor-pointer appearance-none bg-[length:1rem] bg-[right_0.75rem_center] bg-no-repeat pr-10`}
              style={{
                backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`,
              }}
            >
              <option value="CPF">CPF</option>
              <option value="CNPJ">CNPJ</option>
              <option value="EMAIL">E-mail</option>
              <option value="PHONE">Telefone</option>
              <option value="EVP">Aleatória</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Nome do beneficiário</label>
            <input
              type="text"
              disabled={isSubmitting}
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="NeoZap"
              className={inputClass}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 py-3.5 rounded-xl text-sm font-bold text-[#2D3748] bg-slate-100 hover:bg-slate-200/90 transition-colors disabled:opacity-50 border border-slate-200/80"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !canSubmit}
              className="flex-1 py-3.5 rounded-xl text-sm font-bold text-white shadow-md transition-all hover:brightness-105 active:scale-[0.99] disabled:opacity-50 disabled:hover:brightness-100 flex justify-center items-center"
              style={{ backgroundColor: MINT }}
            >
              {isSubmitting ? 'Gerando…' : 'Gerar cobrança'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
