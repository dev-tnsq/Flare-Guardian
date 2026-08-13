"use client";

import { useState, useCallback } from "react";
import { useWriteContract, usePublicClient } from "wagmi";
import type { Hex } from "viem";

export type TxStatus = "idle" | "pending" | "confirming" | "success" | "error";

/** Wraps wagmi's writeContract + waitForTransactionReceipt into a single imperative call
 * with tracked status, so dashboard action buttons don't each re-implement the same
 * pending/confirming/success/error dance. */
export function useTxAction() {
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();
  const [status, setStatus] = useState<TxStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<Hex | null>(null);

  const run = useCallback(
    async (params: Parameters<typeof writeContractAsync>[0]) => {
      setStatus("pending");
      setError(null);
      try {
        const hash = await writeContractAsync(params);
        setTxHash(hash);
        setStatus("confirming");
        if (publicClient) {
          await publicClient.waitForTransactionReceipt({ hash });
        }
        setStatus("success");
        return hash;
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        setStatus("error");
        setError(message);
        throw e;
      }
    },
    [writeContractAsync, publicClient]
  );

  const reset = useCallback(() => {
    setStatus("idle");
    setError(null);
    setTxHash(null);
  }, []);

  return { run, status, error, txHash, reset, isBusy: status === "pending" || status === "confirming" };
}
