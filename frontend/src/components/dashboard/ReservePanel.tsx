"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { parseUnits } from "viem";
import { usePosition } from "@/hooks/useGuardian";
import { abis, contractAddresses } from "@/lib/contracts";
import { useTxAction } from "@/hooks/useTxAction";
import { TxButton } from "./TxButton";
import { Card, StatTile } from "./Card";
import { formatWad } from "@/lib/format";

export function ReservePanel({ address }: { address?: `0x${string}` }) {
  const { data } = usePosition(address);
  const queryClient = useQueryClient();
  const debtTx = useTxAction();
  const collateralTx = useTxAction();
  const [debtAmount, setDebtAmount] = useState("");
  const [collateralAmount, setCollateralAmount] = useState("");

  const disabled = !address || !contractAddresses.lendingPool;
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["position", address] });

  return (
    <Card
      title="Rescue reserve"
      subtitle="Guardian can only draw from funds you pre-fund here — never your live wallet balance"
    >
      <div className="mb-4 grid grid-cols-2 gap-3">
        <StatTile label="Debt reserve" value={`${formatWad(data?.reserves?.debtReserve)} mUSDx`} />
        <StatTile label="Collateral reserve" value={`${formatWad(data?.reserves?.collateralReserve)} mFXRP`} />
      </div>

      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-text-secondary">Fund debt reserve (used for REPAY_DEBT rescues)</label>
          <div className="flex gap-2">
            <input
              type="number"
              min="0"
              step="any"
              value={debtAmount}
              onChange={(e) => setDebtAmount(e.target.value)}
              placeholder="0.0"
              className="w-full rounded-xl border border-border-subtle bg-bg-elevated-2 px-3 py-2.5 text-sm outline-none focus:border-flare-orange/60"
            />
            <div className="w-32 shrink-0">
              <TxButton
                label="Fund"
                status={debtTx.status}
                error={debtTx.error}
                disabled={disabled || !debtAmount}
                variant="secondary"
                onClick={() =>
                  debtTx
                    .run({
                      address: contractAddresses.lendingPool!,
                      abi: abis.MockLendingPool,
                      functionName: "depositDebtReserve",
                      args: [parseUnits(debtAmount || "0", 18)],
                    })
                    .then(invalidate)
                }
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-text-secondary">Fund collateral reserve (used for ADD_COLLATERAL rescues)</label>
          <div className="flex gap-2">
            <input
              type="number"
              min="0"
              step="any"
              value={collateralAmount}
              onChange={(e) => setCollateralAmount(e.target.value)}
              placeholder="0.0"
              className="w-full rounded-xl border border-border-subtle bg-bg-elevated-2 px-3 py-2.5 text-sm outline-none focus:border-flare-orange/60"
            />
            <div className="w-32 shrink-0">
              <TxButton
                label="Fund"
                status={collateralTx.status}
                error={collateralTx.error}
                disabled={disabled || !collateralAmount}
                variant="secondary"
                onClick={() =>
                  collateralTx
                    .run({
                      address: contractAddresses.lendingPool!,
                      abi: abis.MockLendingPool,
                      functionName: "depositCollateralReserve",
                      args: [parseUnits(collateralAmount || "0", 18)],
                    })
                    .then(invalidate)
                }
              />
            </div>
          </div>
        </div>
      </div>
      <p className="mt-4 text-xs text-text-muted">Remember to approve tokens above first if you haven&apos;t already.</p>
    </Card>
  );
}
