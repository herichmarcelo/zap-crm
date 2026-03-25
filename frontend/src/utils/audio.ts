/**
 * Áudio no chat (gravador PTT + detecção de mensagem + URL pública).
 * Centralizado para auditoria e para o player da bolha (WhatsApp-like).
 */

import { publicAssetUrl } from '../config';

/** Ordem de preferência do MediaRecorder (navegadores variam). */
export const RECORDER_MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/ogg',
  'audio/mp4',
] as const;

/** Gravações menores que isso são tratadas como acidente/toque falso. */
export const MIN_VOICE_BLOB_BYTES = 256;

export function pickRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) {
    return '';
  }
  for (const c of RECORDER_MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return '';
}

/** Texto genérico de mídia (texto, imagem, áudio…) vindo do backend / WhatsApp. */
export function isMediaPlaceholderBody(text: string): boolean {
  return /m[ií]dia enviada/i.test(String(text || ''));
}

export type ChatAudioMessageShape = {
  body?: string;
  type?: string | null;
  mediaUrl?: string | null;
};

/**
 * URL reproduzível no &lt;audio&gt;: `mediaUrl` do CRM, ou http(s) embutido no body (legado).
 */
export function resolveChatAudioSrc(msg: ChatAudioMessageShape): string | null {
  const raw = String(msg.mediaUrl || '').trim();
  if (raw) {
    if (/^https?:\/\//i.test(raw)) return raw;
    const viaPublic = publicAssetUrl(raw);
    return viaPublic || raw;
  }
  if (String(msg.type || '').toLowerCase() !== 'audio') return null;
  const body = String(msg.body || '');
  const m = body.match(/https?:\/\/[^\s<>"']+/i);
  return m ? m[0] : null;
}

/** Relógio tipo 0:03 / 1:05 (floor segundos). */
export function formatAudioClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.floor(seconds);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

/** Alturas normalizadas 0–1 para barras da “waveform” (determinísticas por id). */
export function waveformHeights(seed: number, count: number): number[] {
  const n = Math.max(8, Math.min(48, Math.floor(count)));
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    const u = x - Math.floor(x);
    out.push(0.25 + u * 0.75);
  }
  return out;
}
