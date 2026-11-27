/**
 * Placeholder artwork for a card pack, used until real pack photos are
 * uploaded (Phase 2, Supabase Storage).
 */
export default function PackArt({ name, color, className }: { name: string; color: string; className?: string }) {
  const id = `pack-grad-${color.replace(/[^a-z0-9]/gi, "")}`;
  return (
    <svg viewBox="0 0 300 400" className={className} role="img" aria-label={name}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity="0.7" />
        </linearGradient>
      </defs>
      <rect x="20" y="10" width="260" height="380" rx="18" fill={`url(#${id})`} />
      {/* crimped top and bottom of the foil pack */}
      <path d="M20 40h260M20 360h260" stroke="#fff" strokeOpacity=".35" strokeWidth="4" strokeDasharray="6 6" />
      {/* egg emblem */}
      <ellipse cx="150" cy="175" rx="62" ry="80" fill="#fff" fillOpacity=".92" />
      <path d="M150 105v140" stroke={color} strokeWidth="10" strokeLinecap="round" />
      <text x="150" y="305" textAnchor="middle" fill="#fff" fontSize="26" fontWeight="800" fontFamily="var(--font-sans)">
        {name}
      </text>
      <text x="150" y="335" textAnchor="middle" fill="#fff" fillOpacity=".85" fontSize="14" fontWeight="700" letterSpacing="3" fontFamily="var(--font-sans)">
        CHICK WARS
      </text>
    </svg>
  );
}
