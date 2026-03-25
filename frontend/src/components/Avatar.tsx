import { useMemo, useState } from 'react';
import { publicAssetUrl } from '../config';

export type AvatarProps = {
  name: string;
  photoUrl?: string | null;
  size?: number;
  /** @default 'full' */
  rounded?: 'full' | 'lg';
  className?: string;
};

function initialsFromName(name: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function hueFromString(s: string): number {
  let h = 0;
  const str = String(s || 'user');
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h % 360;
}

export function Avatar({ name, photoUrl, size = 40, rounded = 'full', className = '' }: AvatarProps) {
  const [imgErr, setImgErr] = useState(false);
  const r = rounded === 'full' ? 'rounded-full' : 'rounded-xl';
  const px = `${size}px`;
  const initials = useMemo(() => initialsFromName(name), [name]);
  const hue = useMemo(() => hueFromString(name), [name]);
  const src = publicAssetUrl(photoUrl ?? null);

  if (src && !imgErr) {
    return (
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        className={`object-cover shrink-0 ${r} ring-2 ring-white/80 shadow-sm ${className}`}
        style={{ width: px, height: px }}
        onError={() => setImgErr(true)}
      />
    );
  }

  return (
    <div
      className={`flex items-center justify-center shrink-0 font-bold text-white shadow-inner ring-2 ring-white/30 ${r} ${className}`}
      style={{
        width: px,
        height: px,
        fontSize: Math.max(11, Math.round(size * 0.36)),
        background: `linear-gradient(145deg, hsl(${hue} 52% 48%), hsl(${(hue + 40) % 360} 45% 38%))`,
      }}
      aria-hidden
    >
      {initials}
    </div>
  );
}
