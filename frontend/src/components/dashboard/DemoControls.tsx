"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card } from "./Card";

export function DemoControls({ address }: { address?: `0x${string}` }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<"crash" | "reset" | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["position", address] });
    queryClient.invalidateQueries({ queryKey: ["backtest", address] });
  };

  async function crash(dropPct: number) {
    if (!address) return;
    setBusy("crash");
    setMessage(null);
    try {
      await api.demoCrash(address, dropPct);
      setMessage(`Simulated a ${dropPct}% XRP/USD price drop. Watcher should react within ~15s.`);
      invalidate();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "failed");
    } finally {
      setBusy(null);
    }
  }

  async function reset() {
    setBusy("reset");
    setMessage(null);
    try {
      await api.demoReset();
      setMessage("Reset to live FTSOv2 price.");
      invalidate();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card
      title="Demo controls"
      subtitle="Testnet only — scripts a market move so the rescue flow doesn't depend on real volatility during a demo"
      className="border-flare-orange/25"
    >
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!address || busy !== null}
          onClick={() => crash(15)}
          className="rounded-full border border-border-strong px-4 py-2 text-xs font-semibold text-text-primary transition hover:bg-bg-elevated-2 disabled:opacity-50"
        >
          {busy === "crash" ? "Simulating…" : "Simulate -15% move"}
        </button>
        <button
          type="button"
          disabled={!address || busy !== null}
          onClick={() => crash(30)}
          className="rounded-full border border-risk-critical/50 px-4 py-2 text-xs font-semibold text-risk-critical transition hover:bg-risk-critical/10 disabled:opacity-50"
        >
          {busy === "crash" ? "Simulating…" : "Simulate -30% crash"}
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={reset}
          className="rounded-full border border-border-subtle px-4 py-2 text-xs text-text-secondary transition hover:text-text-primary disabled:opacity-50"
        >
          {busy === "reset" ? "Resetting…" : "Reset to live price"}
        </button>
      </div>
      {message && <p className="mt-3 text-xs text-text-secondary">{message}</p>}
    </Card>
  );
}
