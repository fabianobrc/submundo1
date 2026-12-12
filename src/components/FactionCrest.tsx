import React from 'react';
import { getFactionMeta } from '../data/gameData';
import { FactionId } from '../types/game';

interface FactionCrestProps {
  factionId: FactionId;
  alt?: string;
  className?: string;
}

export const FactionCrest: React.FC<FactionCrestProps> = ({
  factionId,
  alt,
  className = 'w-12 h-12 rounded-lg border border-white/15 shrink-0',
}) => {
  const meta = getFactionMeta(factionId);
  if (meta.portraitUrl) {
    return (
      <img
        src={meta.portraitUrl}
        alt={alt || meta.name}
        loading="lazy"
        className={`${className} object-cover`}
      />
    );
  }

  const words = meta.name.split(/\s+/).filter((w) => !['da', 'do', 'das', 'dos', 'e'].includes(w.toLowerCase()));
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : meta.name.slice(0, 2).toUpperCase();

  return (
    <div
      className={`${className} flex flex-col items-center justify-center font-display font-bold select-none`}
      style={{
        background: `linear-gradient(135deg, ${meta.accentHex}38, #0D1117 82%)`,
        color: meta.badgeTextHex,
      }}
      title={alt || meta.name}
    >
      <span className="text-sm leading-none tracking-wider">{initials}</span>
      <span className="text-[8px] font-mono-tabular uppercase tracking-widest opacity-80 mt-0.5">
        Menor
      </span>
    </div>
  );
};
