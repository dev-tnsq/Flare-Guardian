import type {
  BacktestResult,
  DecisionLogEntry,
  EvaluateResult,
  HealthResponse,
  PositionResponse,
  ProofRecord,
  SimulationNone,
  SimulationResult,
} from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8787/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`${path} failed (${res.status}): ${text}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  base: API_BASE,
  health: () => request<HealthResponse>("/health"),
  market: () => request<{ contracts: Record<string, string>; liquidationThresholdBps: string; currentPriceWad: string }>("/market"),
  position: (address: string) => request<PositionResponse>(`/position/${address}`),
  track: (address: string) => request("/track", { method: "POST", body: JSON.stringify({ address }) }),
  decisions: (address?: string) => request<{ decisions: DecisionLogEntry[] }>(`/decisions${address ? `?address=${address}` : ""}`),
  proofs: (address: string) => request<{ proofs: ProofRecord[] }>(`/proofs/${address}`),
  simulate: (body: { address: string; action?: number; amount?: string }) =>
    request<SimulationResult | SimulationNone>("/simulate", { method: "POST", body: JSON.stringify(body) }),
  backtest: (address: string, days = 14) => request<BacktestResult>(`/backtest/${address}?days=${days}`),
  evaluateNow: (address: string) => request<EvaluateResult>(`/evaluate/${address}`, { method: "POST" }),
  demoCrash: (address: string, dropPct = 30) =>
    request<{ ok: boolean; newPriceWad: string; txHash: string; syncTxHash: string }>("/demo/crash", {
      method: "POST",
      body: JSON.stringify({ address, dropPct }),
    }),
  demoReset: () => request<{ ok: boolean; txHash: string }>("/demo/reset", { method: "POST" }),
  faucet: (address: string) => request<{ ok: boolean; txHashes: Record<string, string> }>("/faucet", { method: "POST", body: JSON.stringify({ address }) }),
  streamUrl: () => `${API_BASE}/stream`,
};
