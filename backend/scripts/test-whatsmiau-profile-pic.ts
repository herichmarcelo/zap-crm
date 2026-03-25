/**
 * Testa se o conector (WhatsMiau / whatsmeow) responde aos mesmos endpoints que
 * ChatService.fetchRemoteProfilePictureUrl — necessário para URLs pps.whatsapp.net no CRM.
 *
 * Uso (na pasta backend):
 *   node --require ts-node/register ./scripts/test-whatsmiau-profile-pic.ts <instanceId> <phone>
 * Exemplo:
 *   node --require ts-node/register ./scripts/test-whatsmiau-profile-pic.ts main 5511999999999
 *
 * Variáveis (.env): WHATS_MIAU_BASE_URL (obrigatório), WHATS_MIAU_API_KEY (opcional, header apikey)
 */
import * as path from 'path';
import * as dotenv from 'dotenv';

dotenv.config({ path: path.join(__dirname, '..', '.env') });

import { pickProfilePicUrl, remoteJidFromStoredPhone } from '../src/whatsapp-jid.util';

function headers(apiKey: string | undefined): Record<string, string> {
  const h: Record<string, string> = {};
  if (apiKey) h.apikey = apiKey;
  return h;
}

async function main() {
  const base = process.env.WHATS_MIAU_BASE_URL?.replace(/\/+$/, '');
  const apiKey = process.env.WHATS_MIAU_API_KEY;
  const instanceId = process.argv[2] || process.env.TEST_WHATS_MIAU_INSTANCE || '';
  const phoneArg = process.argv[3] || process.env.TEST_WHATS_MIAU_PHONE || '';

  if (!base) {
    console.error('Defina WHATS_MIAU_BASE_URL no backend/.env');
    process.exit(1);
  }
  if (!instanceId || !phoneArg) {
    console.error(
      'Uso: node --require ts-node/register ./scripts/test-whatsmiau-profile-pic.ts <instanceId> <phone>\n' +
        '  phone = só dígitos ou JID (ex.: 5511...@s.whatsapp.net)\n' +
        '  ou env TEST_WHATS_MIAU_INSTANCE / TEST_WHATS_MIAU_PHONE',
    );
    process.exit(1);
  }

  const jid = remoteJidFromStoredPhone(phoneArg);
  const digits = phoneArg.replace(/\D/g, '');
  const apiHeaders = headers(apiKey);

  console.log('Base URL:', base);
  console.log('Instance:', instanceId);
  console.log('Phone arg:', phoneArg);
  console.log('JID:', jid);
  console.log('---');

  const attempts: Array<{ label: string; url: string; init: RequestInit }> = [
    {
      label: 'POST /v1/chat/profilePic/:instance (body jid)',
      url: `${base}/v1/chat/profilePic/${encodeURIComponent(instanceId)}`,
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jid, remoteJid: jid }),
      },
    },
    {
      label: 'GET /v1/chat/profilePic/:instance?jid=',
      url: `${base}/v1/chat/profilePic/${encodeURIComponent(instanceId)}?jid=${encodeURIComponent(jid)}`,
      init: { method: 'GET' },
    },
    {
      label: 'POST /v1/chat/fetchProfilePictureUrl/:instance',
      url: `${base}/v1/chat/fetchProfilePictureUrl/${encodeURIComponent(instanceId)}`,
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jid, remoteJid: jid, number: digits }),
      },
    },
  ];

  for (const { label, url, init } of attempts) {
    process.stdout.write(`\n[${label}]\n  ${init.method} ${url}\n`);
    try {
      const res = await fetch(url, {
        ...init,
        headers: {
          ...apiHeaders,
          ...(init.headers as Record<string, string>),
        },
      });
      const ct = res.headers.get('content-type') || '';
      const rawText = await res.text();
      process.stdout.write(`  status: ${res.status} content-type: ${ct}\n`);

      if (!res.ok) {
        console.log('  body (preview):', rawText.slice(0, 400));
        continue;
      }

      if (ct.includes('application/json')) {
        let data: unknown;
        try {
          data = JSON.parse(rawText);
        } catch {
          console.log('  JSON inválido, preview:', rawText.slice(0, 300));
          continue;
        }
        const pic = pickProfilePicUrl(data);
        const rawUrl =
          pic ||
          (typeof (data as { url?: unknown }).url === 'string'
            ? (data as { url: string }).url
            : undefined);
        if (rawUrl && String(rawUrl).trim().startsWith('http')) {
          const u = String(rawUrl).trim();
          console.log('  OK — URL obtida (len=' + u.length + '):');
          console.log('  ', u.slice(0, 120) + (u.length > 120 ? '…' : ''));
          if (u.includes('pps.whatsapp.net')) {
            console.log('  (contém pps.whatsapp.net — mesmo padrão do concorrente)');
          }
          process.exit(0);
        }
        console.log('  JSON sem URL reconhecida. Keys:', data && typeof data === 'object' ? Object.keys(data as object).slice(0, 20) : []);
        console.log('  preview:', rawText.slice(0, 500));
      } else {
        console.log('  Resposta não-JSON (preview):', rawText.slice(0, 300));
      }
    } catch (e) {
      console.log('  erro de rede:', e instanceof Error ? e.message : e);
    }
  }

  console.error('\nNenhuma tentativa retornou uma URL http válida. Ajuste o conector ou os paths.');
  process.exit(2);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
