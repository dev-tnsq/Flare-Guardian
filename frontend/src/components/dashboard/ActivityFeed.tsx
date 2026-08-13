"use client";

import { useActivityLog, type ActivityEvent } from "@/hooks/useActivityLog";
import { Card } from "./Card";
import { actionLabel, formatHealthFactor, shortAddress } from "@/lib/format";

export function ActivityFeed() {
  const events = useActivityLog(30);

  return (
    <Card title="Live activity" subtitle="Streaming from the watcher — every position it checks, every decision it makes">
      {events.length === 0 && <p className="text-sm text-text-muted">Waiting for the watcher to tick…</p>}
      <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
        {events.map((e) => (
          <div key={e.id} className="flex items-start gap-3 rounded-lg border border-border-subtle bg-bg-elevated-2 px-3 py-2 text-xs">
            <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: dotColor(e) }} />
            <div className="min-w-0 flex-1">
              <EventLine event={e} />
            </div>
            <span className="shrink-0 text-text-muted">{new Date(e.receivedAt).toLocaleTimeString()}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function dotColor(e: ActivityEvent) {
  if (e.raw.type === "decision") {
    if (e.raw.status === "confirmed") return "#10b981";
    if (e.raw.status === "failed") return "#ff2f5f";
    return "#ffb000";
  }
  if (e.raw.type === "tick") {
    if (e.raw.status === "critical") return "#ff2f5f";
    if (e.raw.status === "warning") return "#ffb000";
    return "#10b981";
  }
  return "#ff6a00";
}

function EventLine({ event }: { event: ActivityEvent }) {
  const { raw } = event;
  if (raw.type === "tick") {
    return (
      <span className="text-text-secondary">
        Checked <span className="text-text-primary">{shortAddress(raw.user)}</span> — HF{" "}
        <span className="mono-figures text-text-primary">{formatHealthFactor(raw.healthFactorWad)}</span> ({raw.status})
      </span>
    );
  }
  if (raw.type === "decision") {
    return (
      <span className="text-text-secondary">
        {raw.status === "confirmed" ? "Rescued" : raw.status === "failed" ? "Rescue failed for" : "Evaluating"}{" "}
        <span className="text-text-primary">{shortAddress(raw.user)}</span> — {actionLabel(raw.action)}
      </span>
    );
  }
  return (
    <span className="text-text-secondary">
      Price update {raw.isDemo && <span className="text-flare-amber">(demo)</span>} —{" "}
      <span className="mono-figures text-text-primary">${(Number(raw.priceWad) / 1e18).toFixed(4)}</span>
    </span>
  );
}
