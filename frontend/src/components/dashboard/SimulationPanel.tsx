"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSimulateAuto } from "@/hooks/useGuardian";
import { Card, StatTile } from "./Card";
import { formatHealthFactor } from "@/lib/format";
import { api } from "@/lib/api";

export function SimulationPanel({ address }: { address?: `0x${string}` }) {
  const { data, isLoading } = useSimulateAuto(address);
  const queryClient = useQueryClient();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function runNow() {
    if (!address) return;
    setRunning(true);
    setResult(null);
    try {
      const res = await api.evaluateNow(address);
      setResult(res.triggered ? `Rescue executed — tx ${res.txHash?.slice(0, 10)}…` : `No action taken: ${res.reason}`);
      queryClient.invalidateQueries({ queryKey: ["position", address] });
      queryClient.invalidateQueries({ queryKey: ["decisions", address] });
    } catch (e) {
      setResult(e instanceof Error ? e.message : "evaluation failed");
    } finally {
      setRunning(false);
    }
  }

  const isNone = data ? "none" in data && data.none : false;

  return (
    <Card
      title="Simulation preview"
      subtitle="What the policy engine would do right now, before it happens on-chain"
      action={
        <button
          type="button"
          onClick={runNow}
          disabled={!address || running}
          className="rounded-full border border-border-strong px-3.5 py-1.5 text-xs font-semibold text-text-primary transition hover:bg-bg-elevated-2 disabled:opacity-50"
        >
          {running ? "Evaluating…" : "Check now"}
        </button>
      }
    >
      {isLoading && <p className="text-sm text-text-muted">Simulating…</p>}

      {!isLoading && data && isNone && "reason" in data && (
        <p className="text-sm text-text-secondary">
          {data.reason.includes("healthy") ? "Position is healthy — no rescue needed." : `No action: ${data.reason}`}
        </p>
      )}

      {!isLoading && data && !isNone && "before" in data && "after" in data && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="mb-2 text-xs font-semibold tracking-[0.15em] text-text-muted uppercase">Before</div>
            <StatTile label="Health factor" value={formatHealthFactor(data.before.healthFactorWad)} />
          </div>
          <div>
            <div className="mb-2 text-xs font-semibold tracking-[0.15em] text-risk-safe uppercase">After {data.actionLabel}</div>
            <StatTile label="Health factor" value={formatHealthFactor(data.after.healthFactorWad)} />
          </div>
        </div>
      )}

      {result && <p className="mt-4 rounded-lg border border-border-subtle bg-bg-elevated-2 p-3 text-xs text-text-secondary">{result}</p>}
    </Card>
  );
}
