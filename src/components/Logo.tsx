/**
 * Chick Wars logo, redrawn as a clean SVG from the hand-drawn original.
 * - "CHICK" in mustard yellow, the "i" is an orange egg with a line through it
 * - "WARS" below in green, with the playful long leg on the "A"
 * Colours come from CSS variables so the logo adapts to light / dark mode.
 */
export default function Logo({
  className,
  title = "Chick Wars",
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 560 420"
      role="img"
      aria-label={title}
      className={className}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <title>{title}</title>

      {/* ---------- CHICK ---------- */}
      <g stroke="var(--logo-yellow)" strokeWidth="24">
        {/* C */}
        <path d="M104 52 C88 34 66 30 50 40 C26 55 20 92 22 116 C25 150 44 168 70 168 C86 168 98 160 108 150" />
        {/* h */}
        <path d="M138 30 L136 168" />
        <path d="M137 112 C150 94 172 88 188 96 C200 103 203 116 203 132 L204 168" />
        <g transform="translate(16 0)">
        {/* C */}
        <path d="M352 56 C338 40 318 36 304 45 C284 58 279 90 281 114 C284 148 300 166 324 166 C340 166 352 158 362 148" />
        {/* K */}
        <path transform="translate(10 0)" d="M396 30 L394 168" />
        <path transform="translate(10 0)" d="M462 40 C440 64 418 86 398 104" />
        <path transform="translate(10 0)" d="M404 102 C428 126 452 150 486 156" />
        </g>
      </g>

      {/* i = orange egg with a line through the middle */}
      <path
        d="M243 18 C262 18 274 48 274 78 C274 108 262 122 243 122 C224 122 212 108 212 78 C212 48 224 18 243 18 Z"
        fill="var(--logo-orange)"
      />
      <path d="M243 30 L243 168" stroke="var(--logo-yellow)" strokeWidth="16" />
      <path d="M243 30 L243 116" stroke="var(--logo-orange-dark)" strokeWidth="6" />

      {/* ---------- WARS ---------- */}
      <g stroke="var(--logo-green)" strokeWidth="26">
        {/* W */}
        <path d="M100 236 C98 280 100 318 112 342 C120 358 136 358 144 342 L162 298 L178 340 C186 358 204 358 210 340 C220 312 222 274 222 238" />
        {/* A (long right leg drops below the line, like the original) */}
        <g transform="translate(8 0)">
        <path d="M244 352 L278 240 L316 396" />
        <path d="M260 312 L300 306" />
        </g>
        {/* R */}
        <path transform="translate(18 0)" d="M346 350 L346 242 C380 234 408 244 408 270 C408 294 382 302 350 302 L406 352" />
        {/* S */}
        <path transform="translate(34 0)" d="M486 254 C470 238 446 238 434 252 C420 268 430 284 452 294 C478 306 490 322 478 340 C466 358 438 360 420 344" />
      </g>
    </svg>
  );
}
