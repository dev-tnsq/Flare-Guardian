"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api } from "@/lib/api";

export function usePosition(address?: string) {
  return useQuery({
    queryKey: ["position", address],
    queryFn: () => api.position(address!),
    enabled: Boolean(address),
    refetchInterval: 6000,
  });
}

export function useDecisions(address?: string) {
  return useQuery({
    queryKey: ["decisions", address],
    queryFn: () => api.decisions(address),
    refetchInterval: 8000,
  });
}

export function useProofs(address?: string) {
  return useQuery({
    queryKey: ["proofs", address],
    queryFn: () => api.proofs(address!),
    enabled: Boolean(address),
    refetchInterval: 15000,
  });
}

export function useBacktest(address?: string, days = 14) {
  return useQuery({
    queryKey: ["backtest", address, days],
    queryFn: () => api.backtest(address!, days),
    enabled: Boolean(address),
    staleTime: 60_000,
  });
}

export function useSimulateAuto(address?: string) {
  return useQuery({
    queryKey: ["simulate-auto", address],
    queryFn: () => api.simulate({ address: address! }),
    enabled: Boolean(address),
    refetchInterval: 10000,
  });
}

export function useMarket() {
  return useQuery({
    queryKey: ["market"],
    queryFn: () => api.market(),
    retry: false,
    staleTime: 30_000,
  });
}

export function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: () => api.health(),
    refetchInterval: 10000,
    retry: false,
  });
}

/** Subscribes to the backend's SSE stream and invalidates the relevant queries live,
 * so the dashboard updates the moment the watcher ticks or a rescue fires — no waiting
 * for the next poll interval. */
export function useGuardianStream(address?: string) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const source = new EventSource(api.streamUrl());
    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === "tick" || payload.type === "decision") {
          if (!address || payload.user?.toLowerCase() === address.toLowerCase()) {
            queryClient.invalidateQueries({ queryKey: ["position", address] });
            queryClient.invalidateQueries({ queryKey: ["decisions", address] });
            queryClient.invalidateQueries({ queryKey: ["proofs", address] });
          }
        }
      } catch {
        // ignore malformed events
      }
    };
    source.onerror = () => {
      // EventSource auto-reconnects; nothing to do here.
    };
    return () => source.close();
  }, [address, queryClient]);
}
