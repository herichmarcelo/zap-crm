/**
 * Contrato de payload para o conector Go (whatsmeow) — cobrança PIX / Review & Pay nativos.
 *
 * Regras (WhatsApp / whatsmeow):
 * - InteractiveMessage direto em waProto.Message (sem DocumentWithCaption / FutureProof).
 * - Nó biz plano: Tag "biz", Attrs apenas native_flow_name.
 * - PIX: native_flow_name = "payment_info", NativeFlowButton.Name = "payment_info"
 * - Review and Pay: native_flow_name = "order_details", NativeFlowButton.Name = "review_and_pay"
 * - ButtonParamsJSON: total_amount.value = centavos; offset = 100 (BRL)
 * - Chave aleatória: key_type "EVP" (nunca "RANDOM")
 *
 * @see connector-reference/whatsmeow-buttons-lists.md (PIX / Review and Pay)
 */

export type PixPaymentFlow = 'pix' | 'review_and_pay';

/** Nó binário no formato esperado pelo conector (equivalente a waBinary.Node serializado). */
export type WaBinaryNodeHint = {
  tag: string;
  attrs: Record<string, string>;
};

/**
 * Equivalente a `strings.ToUpper` + aliases — o WA exige `key_type` em MAIÚSCULAS (ex.: "CPF", não "cpf").
 */
export function normalizePixKeyTypeForNative(input?: string): string {
  const u = String(input ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_');
  if (u === 'RANDOM' || u === 'ALEATORIA' || u === 'ALEATÓRIA') {
    return 'EVP';
  }
  const allowed = new Set(['CPF', 'CNPJ', 'EMAIL', 'PHONE', 'EVP']);
  if (allowed.has(u)) return u;
  return 'CPF';
}

/**
 * WhatsMiau `sendButtons` — campo `keyType` em minúsculas (`cpf`, `cnpj`, `email`, `phone`, `evp`).
 * Reutiliza a mesma normalização do fluxo nativo (EVP para aleatória).
 */
export function normalizePixKeyTypeForSendButtons(input?: string): 'cpf' | 'cnpj' | 'email' | 'phone' | 'evp' {
  return normalizePixKeyTypeForNative(input).toLowerCase() as 'cpf' | 'cnpj' | 'email' | 'phone' | 'evp';
}

export function nativeFlowNameForPaymentFlow(flow: PixPaymentFlow): 'payment_info' | 'order_details' {
  return flow === 'review_and_pay' ? 'order_details' : 'payment_info';
}

/** Nome do botão no protobuf InteractiveMessage.NativeFlowMessage.Buttons[].Name */
export function nativeFlowButtonNameForPaymentFlow(flow: PixPaymentFlow): 'payment_info' | 'review_and_pay' {
  return flow === 'review_and_pay' ? 'review_and_pay' : 'payment_info';
}

/** Um único atributo no nó biz, conforme documentação (sem filhos aninhados). */
export function buildBizAdditionalNode(flow: PixPaymentFlow): WaBinaryNodeHint {
  return {
    tag: 'biz',
    attrs: { native_flow_name: nativeFlowNameForPaymentFlow(flow) },
  };
}

/**
 * PIX — JSON exatamente no formato do manual whatsmeow (payment_info).
 * Inclui order + payment_settings.pix_static_code; offset 100 para centavos.
 */
export function buildPixPaymentInfoButtonParamsJson(params: {
  amountCents: number;
  pixKey: string;
  keyType: string;
  merchantName: string;
  itemName?: string;
  displayText?: string;
  currency?: string;
  referenceId?: string;
}): Record<string, unknown> {
  /** Sempre maiúsculas no JSON (manual whatsmeow / protobuf). */
  const keyType = normalizePixKeyTypeForNative(params.keyType);
  const cents = Math.max(1, Math.floor(Number(params.amountCents)));
  const displayText = params.displayText?.trim() || 'Pagar com PIX';
  const currency = (params.currency ?? 'BRL').trim() || 'BRL';
  const referenceId = params.referenceId?.trim() || `PIX${Date.now()}`;
  const itemName = params.itemName?.trim() || 'Pagamento';
  const merchantName = params.merchantName?.trim() || 'NeoZap';

  return {
    display_text: displayText,
    currency,
    total_amount: {
      value: cents,
      offset: 100,
    },
    reference_id: referenceId,
    type: 'physical-goods',
    order: {
      status: 'pending',
      subtotal: {
        value: cents,
        offset: 100,
      },
      order_type: 'ORDER',
      items: [
        {
          retailer_id: '0',
          product_id: '0',
          name: itemName,
          amount: {
            value: cents,
            offset: 100,
          },
          quantity: 1,
        },
      ],
    },
    payment_settings: [
      {
        type: 'pix_static_code',
        pix_static_code: {
          merchant_name: merchantName,
          key: params.pixKey,
          key_type: keyType,
        },
      },
    ],
  };
}

/**
 * Review and Pay — JSON do manual (botão review_and_pay + biz order_details).
 */
export function buildReviewAndPayButtonParamsJson(params: {
  amountCents: number;
  pixKey: string;
  keyType: string;
  merchantName: string;
  itemName?: string;
  currency?: string;
  referenceId?: string;
  discountCents?: number;
  additionalNote?: string;
  paymentInstruction?: string;
}): Record<string, unknown> {
  const keyType = normalizePixKeyTypeForNative(params.keyType);
  const lineCents = Math.max(1, Math.floor(Number(params.amountCents)));
  const currency = (params.currency ?? 'BRL').trim() || 'BRL';
  const referenceId = params.referenceId?.trim() || `RAP${Date.now()}`;
  const itemName = params.itemName?.trim() || 'Item';
  const merchantName = params.merchantName?.trim() || 'NeoZap';
  const discount = Math.max(0, Math.floor(Number(params.discountCents ?? 0)));

  const orderItems = [
    {
      name: itemName,
      amount: { value: lineCents, offset: 100 },
      quantity: 1,
    },
  ];

  const subtotal = lineCents;
  let totalValue = subtotal - discount;
  if (totalValue < 0) totalValue = 0;

  const paymentSettings: Record<string, unknown>[] = [
    {
      type: 'pix_static_code',
      pix_static_code: {
        merchant_name: merchantName,
        key: params.pixKey,
        key_type: keyType,
      },
    },
  ];

  const order: Record<string, unknown> = {
    status: 'payment_requested',
    subtotal: { value: subtotal, offset: 100 },
    order_type: 'ORDER',
    items: orderItems,
  };
  if (discount > 0) {
    order.discount = { value: discount, offset: 100 };
  }

  const out: Record<string, unknown> = {
    currency,
    payment_settings: paymentSettings,
    order,
    total_amount: {
      value: totalValue,
      offset: 100,
    },
    type: 'physical-goods',
    reference_id: referenceId,
  };

  const note = params.additionalNote?.trim();
  if (note) out.additional_note = note;

  const instr = params.paymentInstruction?.trim();
  if (instr) {
    out.external_payment_configurations = [
      {
        payment_instruction: instr,
        type: 'payment_instruction',
      },
    ];
  }

  return out;
}

/** @deprecated use buildPixPaymentInfoButtonParamsJson */
export function buildPixButtonParamsJson(
  params: Parameters<typeof buildPixPaymentInfoButtonParamsJson>[0],
): Record<string, unknown> {
  return buildPixPaymentInfoButtonParamsJson(params);
}
