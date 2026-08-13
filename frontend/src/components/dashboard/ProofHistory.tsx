"use client";

import { useProofs } from "@/hooks/useGuardian";
import { Card } from "./Card";
import { actionLabel, formatHealthFactor, formatTimestamp, formatWad, shortAddress, shortHex } from "@/lib/format";
import { explorerBaseUrl } from "@/lib/contracts";

export function ProofHistory({ address }: { address?: `0x${string}` }) {
  const { data, isLoading } = useProofs(address);
  const proofs = data?.proofs ?? [];

  return (
    <Card title="Proof & attestation history" subtitle="Every rescue is logged on-chain in ProofRegistry, signed by the attester">
      {isLoading && <p className="text-sm text-text-muted">Loading…</p>}
      {!isLoading && proofs.length === 0 && (
        <p className="text-sm text-text-muted">No rescues recorded yet for this address.</p>
      )}
      {proofs.length > 0 && (
        <div className="-mx-2 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs text-text-muted uppercase">
                <th className="px-2 pb-2 font-medium">Action</th>
                <th className="px-2 pb-2 font-medium">Amount</th>
                <th className="px-2 pb-2 font-medium">HF before → after</th>
                <th className="px-2 pb-2 font-medium">Attester</th>
                <th className="px-2 pb-2 font-medium">Time</th>
              </tr>
            </thead>
            <tbody>
              {proofs.map((p) => (
                <tr key={p.decisionId} className="border-t border-border-subtle">
                  <td className="px-2 py-3 font-medium text-text-primary">{actionLabel(p.action)}</td>
                  <td className="mono-figures px-2 py-3 text-text-secondary">{formatWad(p.amount, 2)}</td>
                  <td className="mono-figures px-2 py-3">
                    <span className="text-text-secondary">{formatHealthFactor(p.healthFactorBefore)}</span>
                    <span className="mx-1.5 text-text-muted">→</span>
                    <span className="font-semibold text-risk-safe">{formatHealthFactor(p.healthFactorAfter)}</span>
                  </td>
                  <td className="px-2 py-3">
                    <a
                      href={`${explorerBaseUrl}/address/${p.attester}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-text-secondary underline decoration-border-strong underline-offset-2 hover:text-text-primary"
                    >
                      {shortAddress(p.attester)}
                    </a>
                  </td>
                  <td className="px-2 py-3 text-text-muted">{formatTimestamp(Number(p.timestamp))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function shortDecisionId(id: string) {
  return shortHex(id);
}
