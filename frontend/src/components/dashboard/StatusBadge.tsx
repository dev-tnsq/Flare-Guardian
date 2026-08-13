const STYLES: Record<string, { color: string; label: string }> = {
  healthy: { color: "#10b981", label: "Healthy" },
  warning: { color: "#ffb000", label: "Warning" },
  critical: { color: "#ff2f5f", label: "Critical" },
  "no-debt": { color: "#a1a1aa", label: "No debt" },
};

export function StatusBadge({ status }: { status: string }) {
  const s = STYLES[status] ?? STYLES.healthy;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold"
      style={{ borderColor: `${s.color}55`, color: s.color, background: `${s.color}14` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
      {s.label}
    </span>
  );
}
