import { createHmac } from 'crypto';

/**
 * Assinatura Shopee Open Platform v2 (HMAC-SHA256, hexadecimal).
 * Base string: partner_id + path + timestamp + [access_token] + [shop_id]
 * (quando existirem token/loja, ex.: chamadas de loja autenticadas).
 *
 * @see https://open.shopee.com/documents
 */
export function generateShopeeSignature(options: {
  partnerKey: string;
  partnerId: number;
  path: string;
  timestamp: number;
  accessToken?: string;
  shopId?: string | number | null;
}): string {
  let base = `${options.partnerId}${options.path}${options.timestamp}`;
  if (options.accessToken) base += options.accessToken;
  if (options.shopId != null && options.shopId !== '') base += String(options.shopId);
  return createHmac('sha256', options.partnerKey).update(base).digest('hex');
}

/** Alias pedido no estilo Go: path + params stringificados (não usado na v2 pública; mantido para extensão). */
export function generateSignatureFromParams(
  partnerKey: string,
  partnerId: number,
  path: string,
  timestamp: number,
  params: Record<string, string>,
): string {
  const accessToken = params.access_token ?? params.accessToken;
  const shopId = params.shop_id ?? params.shopId;
  return generateShopeeSignature({
    partnerKey,
    partnerId,
    path,
    timestamp,
    accessToken: accessToken || undefined,
    shopId: shopId ?? undefined,
  });
}
