import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Mic, Pause, Play } from 'lucide-react';
import { formatAudioClock, waveformHeights } from '../utils/audio';

function initialsFromName(name: string) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

type ChatAudioBubbleProps = {
  src: string;
  fromMe: boolean;
  /** `msg.id` — seed estável para a waveform decorativa. */
  waveformSeed: number;
  /** Foto circular como no WhatsApp (contato ou atendente). */
  avatarUrl?: string | null;
  avatarName?: string;
  /** Link “Transcrever” (só recebidos); sem handler fica só visual. */
  onTranscribe?: () => void;
};

/**
 * Áudio estilo WhatsApp: play, waveform, barra de progresso, avatar com selo de microfone.
 * Enviados: avatar à esquerda; recebidos: avatar à direita.
 */
export function ChatAudioBubble({
  src,
  fromMe,
  waveformSeed,
  avatarUrl,
  avatarName = '?',
  onTranscribe,
}: ChatAudioBubbleProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);

  const bars = useMemo(() => waveformHeights(waveformSeed, 40), [waveformSeed]);
  const initials = useMemo(() => initialsFromName(avatarName), [avatarName]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onMeta = () => setDuration(Number.isFinite(a.duration) ? a.duration : 0);
    const onTime = () => setCurrent(a.currentTime);
    const onEnded = () => {
      setPlaying(false);
      setCurrent(0);
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    a.addEventListener('loadedmetadata', onMeta);
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('ended', onEnded);
    a.addEventListener('play', onPlay);
    a.addEventListener('pause', onPause);
    return () => {
      a.removeEventListener('loadedmetadata', onMeta);
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('ended', onEnded);
      a.removeEventListener('play', onPlay);
      a.removeEventListener('pause', onPause);
    };
  }, [src]);

  const toggle = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) {
      document.querySelectorAll('audio[data-neozap-chat-audio]').forEach((el) => {
        if (el !== a) (el as HTMLAudioElement).pause();
      });
      void a.play().catch(() => undefined);
    } else {
      a.pause();
    }
  }, []);

  const progress = duration > 0 ? Math.min(1, current / duration) : 0;

  const barBg = fromMe ? 'bg-white/40' : 'bg-emerald-600/45';
  const barMuted = fromMe ? 'bg-white/15' : 'bg-slate-300/80';
  const subText = fromMe ? 'text-white/85' : 'text-slate-500';
  const trackBg = fromMe ? 'bg-white/20' : 'bg-slate-200';
  const fillBg = fromMe ? 'bg-white/90' : 'bg-emerald-600';

  const avatar = (
    <div className="relative h-11 w-11 shrink-0 self-center">
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt=""
          className="h-11 w-11 rounded-full object-cover bg-slate-200 ring-2 ring-white/30"
        />
      ) : (
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-full text-[12px] font-bold ring-2 ring-white/30 ${
            fromMe ? 'bg-emerald-700/50 text-white' : 'bg-slate-200 text-slate-600'
          }`}
        >
          {initials}
        </div>
      )}
      <div
        className={`absolute flex h-[18px] w-[18px] items-center justify-center rounded-full border-[2.5px] shadow-sm ${
          fromMe
            ? 'bottom-0 right-0 border-emerald-600 bg-white'
            : 'bottom-0 left-0 border-white bg-[#53bdeb]'
        }`}
        aria-hidden
      >
        <Mic
          className={`h-[9px] w-[9px] ${fromMe ? 'text-emerald-600' : 'text-white'}`}
          strokeWidth={2.5}
        />
      </div>
    </div>
  );

  const player = (
    <div className="flex min-w-0 flex-1 items-stretch gap-2.5 py-0.5">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        data-neozap-chat-audio
        className="hidden"
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'Pausar áudio' : 'Reproduzir áudio'}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${
          fromMe
            ? 'bg-white/20 text-white hover:bg-white/30'
            : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
        }`}
      >
        {playing ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="ml-0.5 h-4 w-4" fill="currentColor" />}
      </button>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
        <div className="flex h-7 w-full items-end gap-[2px]">
          {bars.map((h, i) => {
            const active = bars.length > 1 ? i / (bars.length - 1) <= progress : progress >= 1;
            return (
              <div
                key={i}
                className={`max-w-[4px] min-w-[2px] flex-1 rounded-[1px] ${active ? barBg : barMuted}`}
                style={{ height: `${Math.round(h * 100)}%` }}
              />
            );
          })}
        </div>
        <div className={`flex items-center justify-between text-[11px] font-medium tabular-nums ${subText}`}>
          <span>{formatAudioClock(current)}</span>
          <span>{formatAudioClock(duration)}</span>
        </div>
        <div className={`h-1 overflow-hidden rounded-full ${trackBg}`}>
          <div
            className={`h-full rounded-full transition-[width] duration-150 ease-linear ${fillBg}`}
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-w-[240px] max-w-[min(100%,340px)]">
      <div className={`flex items-stretch gap-2.5 ${fromMe ? 'flex-row' : 'flex-row-reverse'}`}>
        {avatar}
        {player}
      </div>
      {!fromMe && (
        <button
          type="button"
          onClick={() => onTranscribe?.()}
          className="mt-2 text-left text-[13px] font-medium text-[#00A884] hover:underline disabled:opacity-50"
        >
          Transcrever
        </button>
      )}
    </div>
  );
}
