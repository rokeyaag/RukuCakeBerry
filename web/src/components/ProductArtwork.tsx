"use client";

import type { ArtworkKind } from "@/lib/types";

export function ProductArtwork({
  kind,
  accentColor,
}: {
  kind: ArtworkKind;
  accentColor: string;
}) {
  return (
    <div
      className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-2xl border border-[#f1e4d8]"
      style={{
        background: `linear-gradient(135deg, ${accentColor}16 0%, #fffbf5 55%, ${accentColor}26 100%)`,
      }}
    >
      {kind === "winter-cake" && (
        <svg viewBox="0 0 120 96" className="h-24 w-28 drop-shadow-sm" fill="none">
          <ellipse cx="60" cy="80" rx="44" ry="8" fill="#E7D3C1" />
          <rect x="26" y="44" width="68" height="32" rx="10" fill={accentColor} />
          <path
            d="M26 48C34 55 42 55 49 48C56 55 64 55 71 48C78 55 86 55 94 48V42C94 37.5 90.4 34 86 34H34C29.6 34 26 37.5 26 42V48Z"
            fill="#FFF7ED"
          />
          <circle cx="48" cy="30" r="6" fill="#F59E0B" />
          <circle cx="60" cy="27" r="7" fill="#DC2626" />
          <circle cx="72" cy="30" r="6" fill="#F59E0B" />
          <path d="M56 18L60 12L64 18" stroke="#15803D" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )}

      {kind === "celebration-cake" && (
        <svg viewBox="0 0 120 96" className="h-24 w-28 drop-shadow-sm" fill="none">
          <ellipse cx="60" cy="82" rx="44" ry="7" fill="#E7D3C1" />
          <rect x="24" y="52" width="72" height="26" rx="8" fill={accentColor} />
          <rect x="36" y="32" width="48" height="22" rx="7" fill="#FDE68A" />
          <path d="M36 37C44 43 52 43 60 37C68 43 76 43 84 37V32H36V37Z" fill="#FFF1F2" />
          <rect x="58" y="16" width="4" height="14" rx="2" fill="#FB7185" />
          <path d="M60 9C62 12 63 14 60 16C57 14 58 12 60 9Z" fill="#F59E0B" />
        </svg>
      )}

      {kind === "pastry" && (
        <svg viewBox="0 0 120 96" className="h-24 w-28 drop-shadow-sm" fill="none">
          <ellipse cx="60" cy="80" rx="40" ry="7" fill="#E7D3C1" />
          <path d="M26 70L88 40L94 70H26Z" fill={accentColor} />
          <path d="M26 58L89 34L91 44L26 64V58Z" fill="#FFF7ED" />
          <circle cx="78" cy="32" r="7" fill="#E11D48" />
          <path d="M78 24C80 20 84 18 86 19" stroke="#15803D" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )}

      {kind === "singara" && (
        <svg viewBox="0 0 120 96" className="h-24 w-28 drop-shadow-sm" fill="none">
          <ellipse cx="60" cy="79" rx="44" ry="8" fill="#E7D3C1" />
          <path
            d="M36 70C30 56 44 26 54 26C64 26 76 56 70 70C64 76 42 76 36 70Z"
            fill="#D97706"
          />
          <path
            d="M54 72C50 60 62 32 72 32C82 32 94 58 88 70C82 76 60 76 54 72Z"
            fill={accentColor}
          />
          <circle cx="48" cy="48" r="2" fill="#FEF3C7" />
          <circle cx="74" cy="52" r="2" fill="#FEF3C7" />
          <circle cx="67" cy="44" r="1.5" fill="#FEF3C7" />
        </svg>
      )}

      {kind === "somocha" && (
        <svg viewBox="0 0 120 96" className="h-24 w-28 drop-shadow-sm" fill="none">
          <ellipse cx="60" cy="79" rx="44" ry="8" fill="#E7D3C1" />
          <path d="M26 68L54 24L74 68H26Z" fill="#F59E0B" stroke="#92400E" strokeWidth="2" />
          <path d="M48 72L74 28L96 72H48Z" fill={accentColor} stroke="#78350F" strokeWidth="2" />
          <path d="M62 60L74 40L85 60" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}

      {kind === "roll-patties" && (
        <svg viewBox="0 0 120 96" className="h-24 w-28 drop-shadow-sm" fill="none">
          <ellipse cx="60" cy="79" rx="44" ry="8" fill="#E7D3C1" />
          <rect x="24" y="44" width="72" height="24" rx="12" fill={accentColor} />
          <path d="M36 44L48 68M56 44L68 68M76 44L86 68" stroke="#FDE68A" strokeWidth="3" />
        </svg>
      )}

      {kind === "pantry" && (
        <svg viewBox="0 0 120 96" className="h-24 w-28 drop-shadow-sm" fill="none">
          <ellipse cx="60" cy="80" rx="40" ry="7" fill="#E7D3C1" />
          <rect x="38" y="28" width="44" height="48" rx="10" fill="#FFFBEB" stroke={accentColor} strokeWidth="3" />
          <rect x="42" y="20" width="36" height="10" rx="4" fill={accentColor} />
          <rect x="44" y="42" width="32" height="20" rx="4" fill={`${accentColor}30`} />
          <circle cx="60" cy="52" r="5" fill={accentColor} />
        </svg>
      )}
    </div>
  );
}
