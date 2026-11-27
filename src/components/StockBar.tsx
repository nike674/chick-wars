/** "37 / 200 left" with a progress bar. */
export default function StockBar({ left, total, label }: { left: number; total: number; label: string }) {
  const pct = total > 0 ? Math.max(0, Math.min(100, (left / total) * 100)) : 0;
  const low = pct <= 20;
  return (
    <div>
      <p className="mb-1.5 font-bold">
        <span className={`text-2xl ${low ? "text-orange-text" : "text-text"}`}>{left}</span>
        <span className="text-muted"> / {total} {label}</span>
      </p>
      <div
        className="h-3 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={left}
        aria-label={`${left} / ${total} ${label}`}
      >
        <div className={`h-full rounded-full ${low ? "bg-orange" : "bg-green"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
